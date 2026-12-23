import { Injectable } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import {
  CATEGORY_INFO,
  CONSENT_POLICY_VERSION,
  type ConsentChoices,
  type ConsentRegime,
  acceptAll,
  defaultChoices,
  normaliseChoices,
  regimeFor,
  rejectAll,
} from "./consent";

@Injectable()
export class ConsentService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Resolve the visitor's country from the CDN's geo header.
   *
   * Cloudflare, Vercel and most CDNs set one of these. Deliberately no
   * IP-geolocation lookup: that would mean sending a visitor's address to a
   * third party in order to decide whether they consented to third parties.
   * With no header the regime falls back to opt-in, which is the safe answer.
   */
  countryFrom(headers: Record<string, unknown>): string | null {
    const candidates = ["cf-ipcountry", "x-vercel-ip-country", "x-country-code", "x-geo-country"];
    for (const key of candidates) {
      const value = headers[key];
      if (typeof value === "string" && value.length === 2) return value.toUpperCase();
    }
    return null;
  }

  /** What the banner needs on first paint: categories, defaults and the regime. */
  policy(country: string | null) {
    const regime = regimeFor(country);
    return {
      version: CONSENT_POLICY_VERSION,
      regime,
      country,
      categories: CATEGORY_INFO,
      defaults: defaultChoices(regime),
      // Surfaced so the UI can say *why* analytics is pre-enabled, rather than
      // silently pre-ticking a box.
      explanation:
        regime === "opt_in"
          ? "Nothing beyond the essentials runs until you choose."
          : "Analytics runs by default in your region. You can switch it off here at any time, and we never share data for advertising without your explicit agreement.",
    };
  }

  /** The visitor's latest decision, or null when they have not made a current one. */
  async current(identity: { userId?: string | null; anonId?: string | null }) {
    if (!identity.userId && !identity.anonId) return null;

    const record = await this.prisma.consentRecord.findFirst({
      where: identity.userId ? { userId: identity.userId } : { anonId: identity.anonId },
      orderBy: { createdAt: "desc" },
    });
    if (!record) return null;

    // A record written against an older policy is not a decision about the
    // current one, so the caller is told there is none and asks again.
    if (record.version !== CONSENT_POLICY_VERSION) return null;

    return {
      version: record.version,
      choices: {
        essential: true,
        functional: record.functional,
        analytics: record.analytics,
        marketing: record.marketing,
      } satisfies ConsentChoices,
      method: record.method,
      decidedAt: record.createdAt.toISOString(),
    };
  }

  /**
   * Record a decision.
   *
   * Always an insert. Consent has to be demonstrable after the fact, and an
   * update would destroy the evidence of what someone previously agreed to.
   */
  async record(input: {
    userId?: string | null;
    anonId?: string | null;
    method: "accept_all" | "reject_all" | "custom";
    choices?: unknown;
    country: string | null;
    ip?: string | null;
    userAgent?: string | null;
  }) {
    const regime: ConsentRegime = regimeFor(input.country);
    const choices =
      input.method === "accept_all"
        ? acceptAll()
        : input.method === "reject_all"
          ? rejectAll()
          : normaliseChoices(input.choices);

    const record = await this.prisma.consentRecord.create({
      data: {
        userId: input.userId ?? null,
        anonId: input.userId ? null : (input.anonId ?? null),
        version: CONSENT_POLICY_VERSION,
        essential: true,
        functional: choices.functional,
        analytics: choices.analytics,
        marketing: choices.marketing,
        method: input.method,
        regime,
        country: input.country,
        // Stored because a consent record without a timestamp and origin is not
        // evidence of anything. Trimmed to what is needed for that purpose.
        ip: input.ip?.slice(0, 64) ?? null,
        userAgent: input.userAgent?.slice(0, 300) ?? null,
      },
    });

    return {
      version: record.version,
      choices,
      method: record.method,
      decidedAt: record.createdAt.toISOString(),
    };
  }

  /**
   * Attach an anonymous visitor's earlier decision to their account on sign-in.
   *
   * Without this, someone who set their preferences and then signed in would be
   * asked all over again, which reads as the site having ignored them.
   */
  async claimAnonymous(userId: string, anonId: string) {
    const latest = await this.prisma.consentRecord.findFirst({
      where: { anonId, userId: null },
      orderBy: { createdAt: "desc" },
    });
    if (!latest) return null;

    // Copied rather than reassigned: the original anonymous record stays as the
    // evidence of what was agreed before an account existed.
    return this.prisma.consentRecord.create({
      data: {
        userId,
        version: latest.version,
        essential: true,
        functional: latest.functional,
        analytics: latest.analytics,
        marketing: latest.marketing,
        method: latest.method,
        regime: latest.regime,
        country: latest.country,
        ip: latest.ip,
        userAgent: latest.userAgent,
      },
    });
  }

  /** A user's own consent history, for the privacy page and DSAR exports. */
  history(userId: string) {
    return this.prisma.consentRecord.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: 50,
    });
  }
}
