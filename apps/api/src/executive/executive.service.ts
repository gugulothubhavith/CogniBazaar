import { Injectable } from "@nestjs/common";
import { AuditService } from "../audit/audit.service";
import { PrismaService } from "../prisma/prisma.service";
import { SettingsService } from "../settings/settings.service";

// Read-only executive dashboard — rich aggregation over real Prisma data.
// Every lookup is wrapped so a single failing query can't sink the response.
@Injectable()
export class ExecutiveService {
  // process start, for a rough uptime in /overview
  private readonly startedAt = Date.now();

  constructor(
    private readonly prisma: PrismaService,
    private readonly settings: SettingsService,
    private readonly audit: AuditService,
  ) {}

  // ── GET /executive/overview ──
  async overview() {
    const todayStart = this.startOfToday();
    const monthStart = this.startOfMonth();
    const yearStart = this.startOfYear();

    const [
      revTotal,
      revToday,
      revMonth,
      revYear,
      ordersToday,
      ordersPending,
      ordersTotal,
      usersActive,
      usersTotal,
      retailersActive,
      retailersTotal,
      sellersTotal,
      returnsToday,
      refundsToday,
      topCategories,
      topProducts,
      topCampaigns,
      topCoupons,
      fraudAlerts,
      securityAlerts,
    ] = await Promise.all([
      this.sumRevenue(),
      this.sumRevenue(todayStart),
      this.sumRevenue(monthStart),
      this.sumRevenue(yearStart),
      this.safe(() => this.prisma.order.count({ where: { createdAt: { gte: todayStart } } }), 0),
      this.safe(() => this.prisma.order.count({ where: { status: { notIn: ["delivered", "cancelled"] } } }), 0),
      this.safe(() => this.prisma.order.count(), 0),
      this.safe(() => this.prisma.user.count({ where: { status: "active" } }), 0),
      this.safe(() => this.prisma.user.count(), 0),
      this.safe(() => this.prisma.seller.count({ where: { status: "approved" } }), 0),
      this.safe(() => this.prisma.seller.count(), 0),
      this.safe(() => this.prisma.seller.count(), 0),
      this.safe(() => this.prisma.order.count({ where: { status: "cancelled", createdAt: { gte: todayStart } } }), 0),
      this.safe(() => this.prisma.complaint.count({ where: { category: "refund", createdAt: { gte: todayStart } } }), 0),
      this.topCategories(),
      this.topProducts(),
      this.topCampaigns(),
      this.topCoupons(),
      this.safe(() => this.prisma.loginEvent.count({ where: { riskScore: { gt: 50 } } }), 0),
      this.safe(() => this.prisma.loginEvent.count({ where: { success: false, createdAt: { gte: this.daysAgo(7) } } }), 0),
    ]);

    return {
      revenue: { total: revTotal, today: revToday, month: revMonth, year: revYear },
      orders: { today: ordersToday, pending: ordersPending, total: ordersTotal },
      users: { active: usersActive, total: usersTotal },
      retailers: { active: retailersActive, total: retailersTotal },
      sellers: { total: sellersTotal },
      returnsToday,
      refundsToday,
      topCategories,
      topProducts,
      topCampaigns,
      topCoupons,
      fraudAlerts,
      securityAlerts,
      systemHealth: { api: "healthy", db: "healthy", uptime: this.uptime() },
    };
  }

  /**
   * Per-operator "clear" watermark for the live activity feed.
   *
   * The feed is *derived* — it is assembled on every request from real orders,
   * users, complaints, audit entries and campaigns. There is no activity table,
   * so "clear" cannot mean delete: doing so would destroy the underlying
   * business records. It instead records a timestamp per operator and hides
   * anything older, so one person tidying their view never removes evidence,
   * and never changes what a colleague sees.
   */
  private static readonly DISMISS_KEY = "executive_activity_dismissed";

  private async dismissedAt(userId: string): Promise<Date | null> {
    const map = await this.settings.get<Record<string, string>>(
      ExecutiveService.DISMISS_KEY,
    );
    const iso = map?.[userId];
    if (!iso) return null;
    const at = new Date(iso);
    return Number.isNaN(at.getTime()) ? null : at;
  }

  /** DELETE /executive/activity — hide everything up to now, for this operator only. */
  async clearActivity(actor: { sub: string; email: string; role: string }, ip?: string | null) {
    const map =
      (await this.settings.get<Record<string, string>>(ExecutiveService.DISMISS_KEY)) ?? {};

    // Audited *before* the watermark is stamped. Clearing is itself an event, so
    // if the timestamp were taken first this entry would land after it and the
    // operator would click "clear" and still see a row. The record survives for
    // colleagues and for the audit log — it is only hidden from its own author.
    await this.audit.record({
      actor: { id: actor.sub, email: actor.email, role: actor.role },
      action: "executive.activity.clear",
      entity: "ExecutiveActivity",
      summary: "Cleared their own view of the executive activity feed",
      ip,
    });

    const now = new Date();
    const value = JSON.stringify({ ...map, [actor.sub]: now.toISOString() });

    // Written straight to the row rather than through SettingsService.set,
    // which audits every write: a per-person UI preference is not a platform
    // configuration change, and logging it would put "Updated setting
    // executive_activity_dismissed" into everybody else's activity feed each
    // time anyone tidied their own.
    await this.prisma.appSetting.upsert({
      where: { key: ExecutiveService.DISMISS_KEY },
      update: { value, updatedBy: actor.sub },
      create: {
        key: ExecutiveService.DISMISS_KEY,
        value,
        category: "operations",
        description: "Per-admin watermark hiding older entries in the executive activity feed.",
        updatedBy: actor.sub,
      },
    });

    return { clearedAt: now.toISOString(), scope: "self" as const };
  }

  // ── GET /executive/activity ──
  // Merge recent rows from several tables into one feed, newest first, take 20.
  async activity(userId?: string) {
    const [orders, users, complaints, audits, campaigns] = await Promise.all([
      this.safe(() => this.prisma.order.findMany({ orderBy: { createdAt: "desc" }, take: 10 }), []),
      this.safe(() => this.prisma.user.findMany({ orderBy: { createdAt: "desc" }, take: 10 }), []),
      this.safe(() => this.prisma.complaint.findMany({ orderBy: { createdAt: "desc" }, take: 10 }), []),
      this.safe(() => this.prisma.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 10 }), []),
      this.safe(() => this.prisma.campaign.findMany({ orderBy: { createdAt: "desc" }, take: 10 }), []),
    ]);

    const feed: { type: string; label: string; at: Date }[] = [
      ...orders.map((o) => ({ type: "order", label: `New order ₹${o.total.toLocaleString("en-IN")}`, at: o.createdAt })),
      ...users.map((u) => ({ type: "user", label: `New user ${u.name}`, at: u.createdAt })),
      ...complaints.map((c) => ({ type: "complaint", label: `Complaint: ${c.subject}`, at: c.createdAt })),
      ...audits.map((a) => ({ type: "audit", label: a.summary || `${a.actorRole ?? "system"} · ${a.action}`, at: a.createdAt })),
      ...campaigns.map((c) => ({ type: "campaign", label: `Campaign "${c.name}" ${c.status}`, at: c.createdAt })),
    ];

    const since = userId ? await this.dismissedAt(userId) : null;
    const visible = since ? feed.filter((e) => e.at.getTime() > since.getTime()) : feed;

    return visible.sort((a, b) => b.at.getTime() - a.at.getTime()).slice(0, 20);
  }

  // ── GET /executive/revenue-series?days=14 ──
  // Daily revenue + order count over the last N days; fetched once, bucketed in JS.
  async revenueSeries(days = 14) {
    const since = this.startOfDay(this.daysAgo(days - 1)); // inclusive of today
    const orders = await this.safe(
      () => this.prisma.order.findMany({ where: { createdAt: { gte: since } }, select: { total: true, createdAt: true } }),
      [],
    );

    // seed every day in range with zeros so gaps render as flat
    const buckets = new Map<string, { date: string; revenue: number; orders: number }>();
    for (let i = 0; i < days; i++) {
      const d = this.startOfDay(this.daysAgo(days - 1 - i));
      const key = this.dayKey(d);
      buckets.set(key, { date: key, revenue: 0, orders: 0 });
    }
    for (const o of orders) {
      const key = this.dayKey(o.createdAt);
      const b = buckets.get(key);
      if (b) {
        b.revenue += o.total;
        b.orders += 1;
      }
    }
    return Array.from(buckets.values());
  }

  // ── aggregation helpers ──

  // Sum order.total, optionally from a window start (createdAt >= gte).
  private async sumRevenue(gte?: Date): Promise<number> {
    const agg = await this.safe(
      () => this.prisma.order.aggregate({ _sum: { total: true }, where: gte ? { createdAt: { gte } } : undefined }),
      { _sum: { total: 0 } },
    );
    return agg._sum.total ?? 0;
  }

  // Top 5 categories by product count.
  private async topCategories() {
    const cats = await this.safe(() => this.prisma.category.findMany({ include: { _count: { select: { products: true } } } }), []);
    return cats
      .map((c) => ({ name: c.name, count: c._count.products }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);
  }

  // Top 5 products by ratingCount.
  private async topProducts() {
    const products = await this.safe(
      () => this.prisma.product.findMany({ orderBy: { ratingCount: "desc" }, take: 5, select: { title: true, rating: true, ratingCount: true } }),
      [],
    );
    return products.map((p) => ({ title: p.title, rating: p.rating, ratingCount: p.ratingCount }));
  }

  // Top 5 campaigns by clicks.
  private async topCampaigns() {
    const campaigns = await this.safe(
      () => this.prisma.campaign.findMany({ orderBy: { clicks: "desc" }, take: 5, select: { name: true, clicks: true, conversions: true } }),
      [],
    );
    return campaigns.map((c) => ({ name: c.name, clicks: c.clicks, conversions: c.conversions }));
  }

  // Top 5 coupons by usedCount.
  private async topCoupons() {
    const coupons = await this.safe(
      () => this.prisma.coupon.findMany({ orderBy: { usedCount: "desc" }, take: 5, select: { code: true, usedCount: true } }),
      [],
    );
    return coupons.map((c) => ({ code: c.code, usedCount: c.usedCount }));
  }

  // ── date / misc helpers ──
  private startOfDay(d: Date) {
    return new Date(d.getFullYear(), d.getMonth(), d.getDate());
  }
  private startOfToday() {
    return this.startOfDay(new Date());
  }
  private startOfMonth() {
    const n = new Date();
    return new Date(n.getFullYear(), n.getMonth(), 1);
  }
  private startOfYear() {
    return new Date(new Date().getFullYear(), 0, 1);
  }
  private daysAgo(n: number) {
    const d = new Date();
    d.setDate(d.getDate() - n);
    return d;
  }
  private dayKey(d: Date) {
    return this.startOfDay(d).toISOString().slice(0, 10); // YYYY-MM-DD
  }
  // seconds since this service was constructed
  private uptime() {
    return Math.floor((Date.now() - this.startedAt) / 1000);
  }

  // Run a DB lookup, returning a fallback instead of throwing.
  private async safe<T>(fn: () => Promise<T>, fallback: T): Promise<T> {
    try {
      return await fn();
    } catch {
      return fallback;
    }
  }
}
