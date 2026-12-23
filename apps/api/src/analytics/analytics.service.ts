import { Injectable } from "@nestjs/common";
import { CacheService } from "../cache/cache.service";
import { PrismaService } from "../prisma/prisma.service";
import {
  type Breakdown,
  bucketByDay,
  buildCohorts,
  buildFunnel,
  delta,
  paymentHealth,
  rankBreakdown,
  startOfUtcDay,
  totalsFrom,
} from "./aggregate";

/**
 * Analytics aggregates.
 *
 * Every figure is computed from the operational tables rather than a separate
 * warehouse, so it is always current — at the cost of being expensive. Results
 * are cached briefly (the numbers are for decisions, not for a live ticker) and
 * the cache key includes the window, so switching date range is never served a
 * stale answer from a different range.
 */

/** Short enough that a refresh after a change shows it; long enough to absorb a dashboard's parallel panels. */
const TTL_SECONDS = 120;

export type Range = { from: Date; to: Date };

@Injectable()
export class AnalyticsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cache: CacheService,
  ) {}

  /**
   * Resolve a requested window, defaulting to the last 30 days.
   *
   * `to` is pushed to the end of its day so "today" includes orders placed in
   * the last few minutes; without it the current day always reads as near-zero
   * and every dashboard looks like trade collapsed this morning.
   */
  resolveRange(fromIso?: string, toIso?: string, days = 30): Range {
    const to = toIso ? new Date(toIso) : new Date();
    const from = fromIso
      ? new Date(fromIso)
      : new Date(startOfUtcDay(to).getTime() - (days - 1) * 86_400_000);
    if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) {
      const fallbackTo = new Date();
      return {
        from: new Date(startOfUtcDay(fallbackTo).getTime() - (days - 1) * 86_400_000),
        to: fallbackTo,
      };
    }
    const end = new Date(to);
    end.setUTCHours(23, 59, 59, 999);
    return { from: startOfUtcDay(from), to: end };
  }

  /** The equally-long window immediately before `range`, for period-on-period deltas. */
  previousRange(range: Range): Range {
    const span = range.to.getTime() - range.from.getTime();
    return {
      from: new Date(range.from.getTime() - span - 1),
      to: new Date(range.from.getTime() - 1),
    };
  }

  private key(name: string, range: Range, extra = ""): string {
    return `analytics:${name}:${range.from.toISOString()}:${range.to.toISOString()}${extra}`;
  }

  // ── Revenue ────────────────────────────────────────────────────────────────

  async revenue(range: Range) {
    return this.cache.wrap(this.key("revenue", range), TTL_SECONDS, async () => {
      const previous = this.previousRange(range);
      const [current, prior] = await Promise.all([
        this.prisma.order.findMany({
          where: { createdAt: { gte: range.from, lte: range.to }, status: { not: "cancelled" } },
          select: { total: true, userId: true, createdAt: true, sellerCommissionAmt: true, platformFeeAmt: true },
        }),
        this.prisma.order.findMany({
          where: { createdAt: { gte: previous.from, lte: previous.to }, status: { not: "cancelled" } },
          select: { total: true, userId: true },
        }),
      ]);

      const totals = totalsFrom(current);
      const priorTotals = totalsFrom(prior);
      // Net = what the platform actually keeps: commission on the sale plus the
      // per-order fee. GMV is the headline number but not the business.
      const net = current.reduce((n, o) => n + o.sellerCommissionAmt + o.platformFeeAmt, 0);

      return {
        gmv: totals.revenue,
        net,
        orders: totals.orders,
        aov: totals.aov,
        customers: totals.customers,
        deltas: {
          gmv: delta(totals.revenue, priorTotals.revenue),
          orders: delta(totals.orders, priorTotals.orders),
          aov: delta(totals.aov, priorTotals.aov),
          customers: delta(totals.customers, priorTotals.customers),
        },
        series: bucketByDay(current, range.from, range.to),
      };
    });
  }

  // ── Funnel ─────────────────────────────────────────────────────────────────

  async funnel(range: Range) {
    return this.cache.wrap(this.key("funnel", range), TTL_SECONDS, async () => {
      const where = { createdAt: { gte: range.from, lte: range.to } };
      const [intentsCreated, intentsPaid, ordersPlaced, ordersDelivered] = await Promise.all([
        this.prisma.paymentIntent.count({ where }),
        this.prisma.paymentIntent.count({ where: { ...where, status: { in: ["paid", "consumed"] } } }),
        this.prisma.order.count({ where }),
        this.prisma.order.count({ where: { ...where, status: "delivered" } }),
      ]);
      return {
        steps: buildFunnel({ intentsCreated, intentsPaid, ordersPlaced, ordersDelivered }),
        note: "Starts at checkout: the storefront does not track product views, so an earlier step would be invented.",
      };
    });
  }

  // ── Cohorts ────────────────────────────────────────────────────────────────

  async cohorts(months = 6) {
    return this.cache.wrap(`analytics:cohorts:${months}`, TTL_SECONDS, async () => {
      // Cohorts need each customer's *first* order, so the window is the
      // customer lifetime rather than the dashboard's date range.
      const since = new Date();
      since.setUTCMonth(since.getUTCMonth() - (months + 6));
      const orders = await this.prisma.order.findMany({
        where: { createdAt: { gte: since }, status: { not: "cancelled" } },
        select: { userId: true, createdAt: true },
        orderBy: { createdAt: "asc" },
      });
      return { periods: months, rows: buildCohorts(orders, months) };
    });
  }

  // ── Performance breakdowns ─────────────────────────────────────────────────

  async performance(range: Range, limit = 10) {
    return this.cache.wrap(this.key("performance", range, `:${limit}`), TTL_SECONDS, async () => {
      const items = await this.prisma.orderItem.findMany({
        where: { order: { createdAt: { gte: range.from, lte: range.to }, status: { not: "cancelled" } } },
        select: {
          qty: true,
          price: true,
          orderId: true,
          title: true,
          productId: true,
          product: {
            select: {
              categorySlug: true,
              brand: true,
              sellerId: true,
              seller: { select: { name: true } },
            },
          },
        },
      });

      const roll = (keyOf: (i: (typeof items)[number]) => { key: string; label: string } | null) => {
        const map = new Map<string, Breakdown & { orderIds: Set<string> }>();
        for (const i of items) {
          const k = keyOf(i);
          if (!k) continue;
          const row =
            map.get(k.key) ??
            { key: k.key, label: k.label, revenue: 0, orders: 0, units: 0, orderIds: new Set<string>() };
          row.revenue += i.price * i.qty;
          row.units += i.qty;
          row.orderIds.add(i.orderId);
          map.set(k.key, row);
        }
        // `orders` is distinct orders touching this key, not line count — two
        // items from one basket is one order, and counting lines would make
        // multi-item categories look twice as popular as they are.
        return rankBreakdown(
          [...map.values()].map(({ orderIds, ...r }) => ({ ...r, orders: orderIds.size })),
          limit,
        );
      };

      return {
        categories: roll((i) =>
          i.product ? { key: i.product.categorySlug, label: i.product.categorySlug } : null,
        ),
        brands: roll((i) => (i.product ? { key: i.product.brand, label: i.product.brand } : null)),
        sellers: roll((i) =>
          i.product ? { key: i.product.sellerId, label: i.product.seller?.name ?? "Unknown seller" } : null,
        ),
        products: roll((i) => ({ key: i.productId, label: i.title })),
      };
    });
  }

  // ── Payments ───────────────────────────────────────────────────────────────

  async payments(range: Range) {
    return this.cache.wrap(this.key("payments", range), TTL_SECONDS, async () => {
      const intents = await this.prisma.paymentIntent.findMany({
        where: { createdAt: { gte: range.from, lte: range.to } },
        select: { status: true, method: true, provider: true },
      });
      const byProvider = new Map<string, number>();
      for (const i of intents) byProvider.set(i.provider, (byProvider.get(i.provider) ?? 0) + 1);
      return {
        ...paymentHealth(intents),
        byProvider: [...byProvider.entries()].map(([provider, attempts]) => ({ provider, attempts })),
      };
    });
  }

  // ── Inventory health ───────────────────────────────────────────────────────

  async inventory() {
    return this.cache.wrap("analytics:inventory", TTL_SECONDS, async () => {
      const [total, outOfStock, lowStock, noImagery, unpriced] = await Promise.all([
        this.prisma.product.count(),
        this.prisma.product.count({ where: { OR: [{ inStock: false }, { stock: { lte: 0 } }] } }),
        this.prisma.product.count({ where: { stock: { gt: 0, lte: 10 } } }),
        // Products the storefront will render as a bare emoji tile.
        this.prisma.product.count({ where: { images: "[]" } }),
        this.prisma.product.count({ where: { price: { lte: 0 } } }),
      ]);
      const lowest = await this.prisma.product.findMany({
        where: { stock: { gt: 0 } },
        select: { id: true, title: true, stock: true, categorySlug: true },
        orderBy: { stock: "asc" },
        take: 10,
      });
      return { total, outOfStock, lowStock, noImagery, unpriced, lowest };
    });
  }

  // ── Support SLA ────────────────────────────────────────────────────────────

  async support(range: Range) {
    return this.cache.wrap(this.key("support", range), TTL_SECONDS, async () => {
      const complaints = await this.prisma.complaint.findMany({
        where: { createdAt: { gte: range.from, lte: range.to } },
        select: {
          status: true,
          priority: true,
          category: true,
          target: true,
          createdAt: true,
          updatedAt: true,
        },
      });

      const resolved = complaints.filter((c) => c.status === "resolved" || c.status === "closed");
      // updatedAt is the closest thing to a resolution timestamp the model has.
      // It moves on any edit, so this is an upper bound on responsiveness and is
      // labelled as such in the UI rather than presented as a true SLA metric.
      const resolutionMs = resolved.map((c) => c.updatedAt.getTime() - c.createdAt.getTime());
      const avgHours =
        resolutionMs.length === 0
          ? null
          : Math.round((resolutionMs.reduce((a, b) => a + b, 0) / resolutionMs.length / 3_600_000) * 10) / 10;

      const tally = (pick: (c: (typeof complaints)[number]) => string) => {
        const m = new Map<string, number>();
        for (const c of complaints) m.set(pick(c), (m.get(pick(c)) ?? 0) + 1);
        return [...m.entries()].map(([key, count]) => ({ key, count })).sort((a, b) => b.count - a.count);
      };

      return {
        total: complaints.length,
        open: complaints.filter((c) => c.status === "open").length,
        inProgress: complaints.filter((c) => c.status === "in_progress").length,
        resolved: resolved.length,
        urgent: complaints.filter((c) => c.priority === "urgent").length,
        avgResolutionHours: avgHours,
        avgResolutionCaveat: "Upper bound — derived from last-updated, not a recorded resolution time.",
        byCategory: tally((c) => c.category),
        byTarget: tally((c) => c.target),
      };
    });
  }

  // ── Everything, for the dashboard's first paint ────────────────────────────

  async overview(range: Range) {
    const [revenue, funnel, payments, inventory, support, performance] = await Promise.all([
      this.revenue(range),
      this.funnel(range),
      this.payments(range),
      this.inventory(),
      this.support(range),
      this.performance(range, 5),
    ]);
    return {
      range: { from: range.from.toISOString(), to: range.to.toISOString() },
      revenue,
      funnel,
      payments,
      inventory,
      support,
      performance,
    };
  }
}
