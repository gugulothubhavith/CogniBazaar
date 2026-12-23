import { BadRequestException, Injectable, Logger } from "@nestjs/common";
// NOTE: constructor-injected classes must be VALUE imports. `import type` is
// erased at compile time, leaving `emitDecoratorMetadata` with `Object`, and
// Nest then fails to resolve the dependency at boot. Only `Actor` — a pure
// type — may use `import type` here.
import { ConfigService } from "@nestjs/config";
import { AuditService } from "../audit/audit.service";
import type { Actor } from "../catalog/catalog.service";
import { PrismaService } from "../prisma/prisma.service";
import { RealtimeGateway } from "../realtime/realtime.gateway";
import {
  COMPANY_DEFAULTS,
  COMPANY_KEYS,
  type CompanyBanking,
  type CompanyBrand,
  type CompanyContacts,
  type CompanyIdentity,
  type CompanyOfficers,
  type CompanyProfile,
  type DocumentPolicy,
  isCompanyKey,
  normaliseAndValidate,
  normaliseBanking,
  normaliseBrand,
  normaliseContacts,
  normaliseDocumentPolicy,
  normaliseIdentity,
  normaliseOfficers,
} from "./company.config";

/** Strongly-typed shapes for the well-known settings keys. */
export type PlatformFee = { enabled: boolean; amount: number };
export type CommissionConfig = { enabled: boolean; defaultPct: number };
export type ToggleSetting = { enabled: boolean };
/** What the courier charges the buyer, and the basket size that waives it. */
export type DeliveryFee = { enabled: boolean; amount: number; freeAbove: number };

const DEFAULTS: Record<string, unknown> = {
  platform_fee: { enabled: true, amount: 2 },
  commission: { enabled: true, defaultPct: 10 },
  // Delivery is charged by the courier and passed through. It lives here rather
  // than in the storefront because the figure the shopper is shown and the
  // figure they are charged must come from the same place.
  delivery_fee: { enabled: true, amount: 49, freeAbove: 499 },
  subscriptions_enabled: { enabled: true },
  ai_gating_enabled: { enabled: true },
  // Require an emailed code after a correct password. Off by default: it is a
  // real friction/assurance trade-off and should be a deliberate choice.
  login_otp_required: { enabled: false },
  // Company identity registry — see company.config.ts. Printed on every
  // invoice, label, email and legal page.
  [COMPANY_KEYS.identity]: COMPANY_DEFAULTS.identity,
  [COMPANY_KEYS.banking]: COMPANY_DEFAULTS.banking,
  [COMPANY_KEYS.contacts]: COMPANY_DEFAULTS.contacts,
  [COMPANY_KEYS.officers]: COMPANY_DEFAULTS.officers,
  [COMPANY_KEYS.brand]: COMPANY_DEFAULTS.brand,
  [COMPANY_KEYS.documents]: COMPANY_DEFAULTS.documents,
};

/**
 * Admin-controlled key/value configuration store. A single table (AppSetting)
 * holds the per-order platform fee, the global commission fallback and the
 * master on/off toggles — each value is JSON-encoded so booleans, numbers and
 * objects all live in one place. Reads fall back to DEFAULTS so the platform
 * behaves sanely before anything is seeded.
 */
@Injectable()
export class SettingsService {
  private readonly log = new Logger("Settings");

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly realtime: RealtimeGateway,
    private readonly config: ConfigService,
  ) {}

  /**
   * Push a company-registry change to every open storefront tab and purge the
   * storefront's server-side data cache.
   *
   * Two mechanisms because the storefront renders these details in two places:
   * Server Components (footer, legal pages) read through Next's data cache, so
   * that cache must be revalidated server-to-server; open browser tabs then
   * re-render on the socket event. Either alone leaves stale output somewhere.
   *
   * Both are best-effort — an administrator's save must never fail because the
   * storefront is down or the socket server is unreachable.
   */
  private async publishCompanyChange(key: string): Promise<void> {
    try {
      this.realtime.broadcast("company:updated", { key, at: new Date().toISOString() });
    } catch (err) {
      this.log.warn(`realtime company:updated failed — ${String(err)}`);
    }

    const webUrl = process.env.PUBLIC_WEB_URL;
    const secret = process.env.REVALIDATE_SECRET;
    if (!webUrl || !secret) {
      // Without a shared secret the storefront refuses revalidation, so open
      // pages fall back to the 60s window rather than updating instantly.
      this.log.debug("PUBLIC_WEB_URL or REVALIDATE_SECRET unset — skipping cache purge");
      return;
    }
    try {
      const res = await fetch(`${webUrl}/api/revalidate`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-revalidate-secret": secret },
        body: JSON.stringify({ tag: "company-profile" }),
        signal: AbortSignal.timeout(5000),
      });
      if (!res.ok) this.log.warn(`storefront revalidate returned ${res.status}`);
    } catch (err) {
      this.log.warn(`storefront revalidate failed — ${String(err)}`);
    }
  }

  /** All settings, decoded — for the admin settings screen. */
  async all() {
    const rows = await this.prisma.appSetting.findMany({ orderBy: { key: "asc" } });
    return rows.map((r) => ({
      key: r.key,
      value: this.decode(r.value),
      category: r.category,
      description: r.description,
      updatedAt: r.updatedAt,
    }));
  }

  /** Storefront-safe subset (no secrets) — consumed by the web/admin clients. */
  async publicSettings() {
    return {
      platformFee: await this.platformFee(),
      deliveryFee: await this.deliveryFee(),
      subscriptionsEnabled: (await this.toggle("subscriptions_enabled")).enabled,
      aiGatingEnabled: (await this.toggle("ai_gating_enabled")).enabled,
      // Where the storefront lives. Served from here rather than duplicated as
      // a VITE_ variable so the admin's preview pane needs no extra config —
      // all deployment URLs stay in the single root .env.
      webUrl: this.config.get<string>("PUBLIC_WEB_URL") ?? "http://localhost:3000",
    };
  }

  async get<T = unknown>(key: string): Promise<T> {
    const row = await this.prisma.appSetting.findUnique({ where: { key } });
    if (!row) return (DEFAULTS[key] as T) ?? (null as T);
    return this.decode(row.value) as T;
  }

  async set(
    key: string,
    value: unknown,
    actor?: Actor,
    opts: { category?: string; description?: string } = {},
  ) {
    // Company identity is normalised to a complete shape and format-checked
    // before it is stored, so downstream renderers (PDF, email, legal pages)
    // never have to defend against a half-written or malformed profile.
    let toStore = value;
    let defaultCategory = "monetization";
    if (isCompanyKey(key)) {
      const { value: normalised, errors } = normaliseAndValidate(key, value);
      if (errors.length) throw new BadRequestException(errors);
      toStore = normalised;
      defaultCategory = "company";
    }
    const encoded = JSON.stringify(toStore ?? {});
    const row = await this.prisma.appSetting.upsert({
      where: { key },
      update: { value: encoded, updatedBy: actor?.sub ?? null },
      create: {
        key,
        value: encoded,
        category: opts.category ?? defaultCategory,
        description: opts.description ?? null,
        updatedBy: actor?.sub ?? null,
      },
    });
    await this.audit.record({
      actor: actor ? { id: actor.sub, email: actor.email, role: actor.role } : null,
      action: "setting.update",
      entity: "AppSetting",
      entityId: key,
      summary: `Updated setting ${key}`,
      meta: { value },
    });

    // Company details are rendered on every storefront page, so a save has to
    // reach open tabs immediately rather than waiting out a cache window.
    if (isCompanyKey(key)) await this.publishCompanyChange(key);

    return {
      key: row.key,
      value: this.decode(row.value),
      category: row.category,
      description: row.description,
    };
  }

  // ── Typed accessors used across the backend ──

  async platformFee(): Promise<PlatformFee> {
    const v = await this.get<Partial<PlatformFee>>("platform_fee");
    return { enabled: v?.enabled ?? true, amount: Math.max(0, Number(v?.amount ?? 2)) };
  }

  async deliveryFee(): Promise<DeliveryFee> {
    const v = await this.get<Partial<DeliveryFee>>("delivery_fee");
    return {
      enabled: v?.enabled ?? true,
      amount: Math.max(0, Number(v?.amount ?? 49)),
      freeAbove: Math.max(0, Number(v?.freeAbove ?? 499)),
    };
  }

  /**
   * What delivery costs this basket.
   *
   * The single rule, shared by the cart quote, the payment total and the order
   * itself — three places that must agree to the rupee or the customer is shown
   * one figure and charged another.
   */
  async deliveryCharge(subtotal: number, freeShipping = false): Promise<number> {
    const cfg = await this.deliveryFee();
    if (!cfg.enabled || freeShipping) return 0;
    if (cfg.freeAbove > 0 && subtotal >= cfg.freeAbove) return 0;
    return cfg.amount;
  }

  async commissionConfig(): Promise<CommissionConfig> {
    const v = await this.get<Partial<CommissionConfig>>("commission");
    return { enabled: v?.enabled ?? true, defaultPct: Math.max(0, Number(v?.defaultPct ?? 10)) };
  }

  async toggle(key: string): Promise<ToggleSetting> {
    const v = await this.get<Partial<ToggleSetting>>(key);
    return { enabled: v?.enabled ?? true };
  }

  // ── Company identity registry ──
  //  Every accessor returns a complete shape (defaults merged in), so callers
  //  never need optional chaining. See company.config.ts.

  async companyIdentity(): Promise<CompanyIdentity> {
    return normaliseIdentity(await this.get(COMPANY_KEYS.identity));
  }

  async companyBanking(): Promise<CompanyBanking> {
    return normaliseBanking(await this.get(COMPANY_KEYS.banking));
  }

  async companyContacts(): Promise<CompanyContacts> {
    return normaliseContacts(await this.get(COMPANY_KEYS.contacts));
  }

  async companyOfficers(): Promise<CompanyOfficers> {
    return normaliseOfficers(await this.get(COMPANY_KEYS.officers));
  }

  async companyBrand(): Promise<CompanyBrand> {
    return normaliseBrand(await this.get(COMPANY_KEYS.brand));
  }

  async documentPolicy(): Promise<DocumentPolicy> {
    return normaliseDocumentPolicy(await this.get(COMPANY_KEYS.documents));
  }

  /**
   * The whole company profile in one round trip. Read on every document render
   * and every legal page, so the five rows are fetched together rather than
   * one query per section.
   */
  async companyProfile(): Promise<CompanyProfile> {
    const rows = await this.prisma.appSetting.findMany({
      where: { key: { in: Object.values(COMPANY_KEYS) } },
    });
    const byKey = new Map(rows.map((r) => [r.key, this.decode(r.value)]));
    return {
      identity: normaliseIdentity(byKey.get(COMPANY_KEYS.identity)),
      banking: normaliseBanking(byKey.get(COMPANY_KEYS.banking)),
      contacts: normaliseContacts(byKey.get(COMPANY_KEYS.contacts)),
      officers: normaliseOfficers(byKey.get(COMPANY_KEYS.officers)),
      brand: normaliseBrand(byKey.get(COMPANY_KEYS.brand)),
      documents: normaliseDocumentPolicy(byKey.get(COMPANY_KEYS.documents)),
    };
  }

  private decode(s: string): unknown {
    try {
      return JSON.parse(s);
    } catch {
      return {};
    }
  }
}
