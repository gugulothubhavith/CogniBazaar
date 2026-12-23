import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { PrismaService } from "../prisma/prisma.service";
import { SettingsService } from "../settings/settings.service";
import { renderEmailHtml, renderEmailText } from "./email-layout";
import { EMAIL_TEMPLATES, type TemplateKey } from "./email-templates";
import type { Channel, MessageClass, Topic } from "./preferences";
import { PreferencesService } from "./preferences.service";

export type DeliveryResult = { channel: string; sent: boolean; reason?: string };

/**
 * Real multi-channel delivery for notifications. Each adapter sends via its
 * provider when the relevant env keys are set; otherwise it logs and reports
 * `sent:false` so the app keeps working without credentials (demo-safe).
 *
 *   Email     → Resend        (RESEND_API_KEY, EMAIL_FROM)
 *   SMS       → Twilio        (TWILIO_SID, TWILIO_TOKEN, TWILIO_SMS_FROM)
 *   WhatsApp  → Twilio        (TWILIO_SID, TWILIO_TOKEN, TWILIO_WHATSAPP_FROM)
 *   Push      → FCM           (FCM_SERVER_KEY)  [needs a device token]
 */
@Injectable()
export class DeliveryService {
  private readonly log = new Logger("Delivery");

  constructor(
    private readonly config: ConfigService,
    private readonly prisma: PrismaService,
    private readonly settings: SettingsService,
    private readonly preferences: PreferencesService,
  ) {}

  /**
   * Deliver one message on one channel to one user.
   *
   * `messageClass` decides how much the user's preferences bind: security mail
   * always goes, transactional respects the channel switches, marketing
   * respects channel, topic and quiet hours. Callers that don't pass one get
   * "transactional", which is the safe middle — it will not suppress an order
   * update, and will not push a promotion past an opt-out either.
   */
  async deliver(
    channel: string,
    userId: string | null,
    title: string,
    body: string,
    opts: { messageClass?: MessageClass; topic?: Topic; templateKey?: string } = {},
  ): Promise<DeliveryResult> {
    const messageClass = opts.messageClass ?? "transactional";

    const verdict = await this.preferences.allows(
      userId,
      channel as Channel,
      messageClass,
      opts.topic,
    );
    if (!verdict.allowed) {
      // Recorded as "suppressed", not "failed": when a support agent is asked
      // why an email never arrived, "they turned it off" and "it broke" are
      // different answers and must not look alike.
      await this.preferences.record({
        userId,
        channel,
        templateKey: opts.templateKey,
        subject: title,
        status: "suppressed",
        reason: verdict.reason,
      });
      return { channel, sent: false, reason: verdict.reason };
    }

    if (channel === "in_app") {
      await this.preferences.record({
        userId,
        channel,
        templateKey: opts.templateKey,
        subject: title,
        status: "sent",
      });
      return { channel, sent: true }; // persisted as a Notification row
    }

    const user = userId
      ? await this.prisma.user.findUnique({
          where: { id: userId },
          select: { email: true, phone: true, name: true },
        })
      : null;

    let result: DeliveryResult;
    try {
      switch (channel) {
        case "email":
          result = await this.email(user?.email ?? undefined, user?.name ?? "there", title, body);
          break;
        case "sms":
          result = await this.sms(user?.phone ?? undefined, `${title}\n${body}`);
          break;
        case "whatsapp":
          result = await this.whatsapp(user?.phone ?? undefined, `*${title}*\n${body}`);
          break;
        case "push":
          result = this.push();
          break;
        default:
          result = { channel, sent: false, reason: "unknown channel" };
      }
    } catch (err) {
      this.log.error(`${channel} send failed: ${(err as Error).message}`);
      result = { channel, sent: false, reason: "provider error" };
    }

    await this.preferences.record({
      userId,
      channel,
      templateKey: opts.templateKey,
      subject: title,
      status: result.sent ? "sent" : "failed",
      reason: result.reason,
    });
    return result;
  }

  /**
   * Send one of the declared transactional templates.
   *
   * Preferred over `deliver("email", …)`: that path takes a title and a body
   * string and wraps them in a bare `<p>`, which is what every outbound email
   * used to look like. This renders the branded layout with a plain-text
   * alternative, which is what actually reaches an inbox looking like a real
   * company sent it.
   */
  async sendTemplate(
    key: TemplateKey,
    to: { email?: string | null; name?: string | null },
    values: Record<string, string>,
    opts: { unsubscribeUrl?: string; userId?: string | null; topic?: Topic } = {},
  ): Promise<DeliveryResult> {
    const template = EMAIL_TEMPLATES[key];
    if (!template) return { channel: "email", sent: false, reason: `unknown template "${key}"` };
    if (!to.email) return { channel: "email", sent: false, reason: "no recipient email" };

    const company = await this.settings.companyProfile();
    const merged = { name: to.name ?? "there", brand: company.identity.brand, ...values };

    const content = template.build(merged);
    const subject = template.subject(merged);

    // The template declares its own class, so a one-time code is never
    // suppressed by an email opt-out while a promotion still is.
    const messageClass: MessageClass =
      template.category === "security"
        ? "security"
        : template.category === "promotional"
          ? "marketing"
          : "transactional";

    const verdict = await this.preferences.allows(opts.userId ?? null, "email", messageClass, opts.topic);
    if (!verdict.allowed) {
      await this.preferences.record({
        userId: opts.userId ?? null,
        channel: "email",
        templateKey: key,
        subject,
        status: "suppressed",
        reason: verdict.reason,
      });
      return { channel: "email", sent: false, reason: verdict.reason };
    }

    const result = await this.sendEmail(
      to.email,
      subject,
      renderEmailHtml(content, company, opts),
      renderEmailText(content, company),
    );
    await this.preferences.record({
      userId: opts.userId ?? null,
      channel: "email",
      templateKey: key,
      subject,
      status: result.sent ? "sent" : "failed",
      reason: result.reason,
    });
    return result;
  }

  /** Render a template without sending — powers the admin preview. */
  async renderTemplate(key: TemplateKey, values?: Record<string, string>) {
    const template = EMAIL_TEMPLATES[key];
    const company = await this.settings.companyProfile();
    const merged = { brand: company.identity.brand, ...template.sample, ...(values ?? {}) };
    const content = template.build(merged);
    return {
      key,
      label: template.label,
      category: template.category,
      subject: template.subject(merged),
      html: renderEmailHtml(content, company),
      text: renderEmailText(content, company),
      variables: Object.keys(template.sample),
    };
  }

  /** The one place an email actually leaves the building. */
  private async sendEmail(
    to: string,
    subject: string,
    html: string,
    text: string,
  ): Promise<DeliveryResult> {
    const key = this.config.get<string>("RESEND_API_KEY");
    const from = this.config.get<string>("EMAIL_FROM") ?? "CogniBazaar <onboarding@resend.dev>";
    if (!key) return this.stub("email", "RESEND_API_KEY not set");

    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      // `text` alongside `html`: a message with no plain-text part scores worse
      // with spam filters and is unreadable to anything that refuses HTML.
      body: JSON.stringify({ from, to: [to], subject, html, text }),
    });
    return this.report("email", res.ok, `Resend ${res.status}`);
  }

  /**
   * Legacy plain email, kept for ad-hoc admin sends that have no template.
   * Still rendered through the branded layout so nothing leaves looking bare.
   */
  private async email(to: string | undefined, name: string, subject: string, body: string) {
    if (!to) return { channel: 'email', sent: false, reason: 'no recipient email' };
    const company = await this.settings.companyProfile();
    const content = {
      preview: body.slice(0, 120),
      greeting: `Hi ${name},`,
      blocks: [{ kind: 'paragraph' as const, text: body }],
    };
    return this.sendEmail(
      to,
      subject,
      renderEmailHtml(content, company),
      renderEmailText(content, company),
    );
  }

  // ── SMS (Twilio) ──
  private async sms(to: string | undefined, text: string) {
    const from = this.config.get<string>("TWILIO_SMS_FROM");
    return this.twilio("sms", to, from, text);
  }

  // ── WhatsApp (Twilio) ──
  private async whatsapp(to: string | undefined, text: string) {
    const fromRaw = this.config.get<string>("TWILIO_WHATSAPP_FROM");
    const to2 = to ? `whatsapp:${this.normalize(to)}` : undefined;
    const from = fromRaw ? `whatsapp:${this.normalize(fromRaw)}` : undefined;
    return this.twilioRaw("whatsapp", to2, from, text);
  }

  private twilio(channel: string, to: string | undefined, from: string | undefined, text: string) {
    return this.twilioRaw(channel, to ? this.normalize(to) : undefined, from, text);
  }

  private async twilioRaw(channel: string, to: string | undefined, from: string | undefined, text: string) {
    const sid = this.config.get<string>("TWILIO_SID");
    const token = this.config.get<string>("TWILIO_TOKEN");
    if (!sid || !token || !from) return this.stub(channel, "Twilio creds not set");
    if (!to) return { channel, sent: false, reason: "no recipient phone" };
    const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
      method: "POST",
      headers: {
        Authorization: `Basic ${Buffer.from(`${sid}:${token}`).toString("base64")}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({ To: to, From: from, Body: text }).toString(),
    });
    return this.report(channel, res.ok, `Twilio ${res.status}`);
  }

  // ── Push (FCM) — requires a stored device token; logged until wired ──
  private push(): DeliveryResult {
    const key = this.config.get<string>("FCM_SERVER_KEY");
    if (!key) return this.stub("push", "FCM_SERVER_KEY not set");
    return { channel: "push", sent: false, reason: "no device token stored" };
  }

  // Strip spaces/dashes; phones must be E.164 (+91…) for Twilio.
  private normalize(phone: string) {
    return phone.replace(/[\s-]/g, "");
  }

  private stub(channel: string, reason: string): DeliveryResult {
    this.log.warn(`📣 [${channel}] not sent (${reason}) — logged only`);
    return { channel, sent: false, reason };
  }

  private report(channel: string, ok: boolean, detail: string): DeliveryResult {
    if (ok) this.log.log(`✅ [${channel}] delivered (${detail})`);
    else this.log.error(`❌ [${channel}] failed (${detail})`);
    return { channel, sent: ok, reason: ok ? undefined : detail };
  }
}
