/**
 * Pure aggregation helpers for the analytics module.
 *
 * Kept free of Prisma and Nest so the arithmetic that operators will make
 * decisions from can be tested directly, with fixtures, instead of only being
 * exercised through a live database where an off-by-one in a date bucket looks
 * exactly like a quiet week.
 */

export type DayBucket = { date: string; revenue: number; orders: number };

/** `YYYY-MM-DD` in UTC. Used as the bucket key everywhere in this module. */
export function dayKey(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function startOfUtcDay(d: Date): Date {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}

/** Inclusive list of `YYYY-MM-DD` keys from `from` to `to`. */
export function dayRange(from: Date, to: Date): string[] {
  const keys: string[] = [];
  const cursor = startOfUtcDay(from);
  const end = startOfUtcDay(to);
  // Guard against an inverted range producing an unbounded loop.
  if (cursor.getTime() > end.getTime()) return keys;
  while (cursor.getTime() <= end.getTime()) {
    keys.push(dayKey(cursor));
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return keys;
}

/**
 * Bucket orders into a dense daily series.
 *
 * Dense matters: a sparse series makes a day with no sales disappear from the
 * chart entirely, so a dead Tuesday renders as a straight line between Monday
 * and Wednesday and reads as steady trade.
 */
export function bucketByDay(
  orders: { total: number; createdAt: Date }[],
  from: Date,
  to: Date,
): DayBucket[] {
  const buckets = new Map<string, DayBucket>(
    dayRange(from, to).map((date) => [date, { date, revenue: 0, orders: 0 }]),
  );
  for (const o of orders) {
    const b = buckets.get(dayKey(o.createdAt));
    // Orders outside the requested window are ignored rather than folded into
    // the nearest edge, which would inflate the first or last column.
    if (!b) continue;
    b.revenue += o.total;
    b.orders += 1;
  }
  return [...buckets.values()];
}

/** Percentage change from `previous` to `current`, or null when there's no base. */
export function delta(current: number, previous: number): number | null {
  // A jump from zero is not "infinity percent" — it has no meaningful
  // percentage, and rendering one would be worse than rendering nothing.
  if (previous === 0) return null;
  return Math.round(((current - previous) / previous) * 1000) / 10;
}

export type Totals = {
  revenue: number;
  orders: number;
  /** Average order value. */
  aov: number;
  /** Distinct buyers in the window. */
  customers: number;
};

export function totalsFrom(orders: { total: number; userId: string }[]): Totals {
  const revenue = orders.reduce((n, o) => n + o.total, 0);
  return {
    revenue,
    orders: orders.length,
    aov: orders.length === 0 ? 0 : Math.round(revenue / orders.length),
    customers: new Set(orders.map((o) => o.userId)).size,
  };
}

export type FunnelStep = { step: string; count: number; ratePct: number | null };

/**
 * Checkout funnel from payment intents and the orders they became.
 *
 * The storefront has no view-tracking, so the funnel starts where the data
 * genuinely starts — at a created payment intent. Inventing a "product views"
 * step from nothing would make every downstream rate meaningless.
 */
export function buildFunnel(input: {
  intentsCreated: number;
  intentsPaid: number;
  ordersPlaced: number;
  ordersDelivered: number;
}): FunnelStep[] {
  const { intentsCreated, intentsPaid, ordersPlaced, ordersDelivered } = input;
  const rate = (n: number) => (intentsCreated === 0 ? null : Math.round((n / intentsCreated) * 1000) / 10);
  return [
    { step: "Checkout started", count: intentsCreated, ratePct: intentsCreated === 0 ? null : 100 },
    { step: "Payment succeeded", count: intentsPaid, ratePct: rate(intentsPaid) },
    { step: "Order placed", count: ordersPlaced, ratePct: rate(ordersPlaced) },
    { step: "Delivered", count: ordersDelivered, ratePct: rate(ordersDelivered) },
  ];
}

export type CohortRow = {
  /** `YYYY-MM` of the customer's first order. */
  cohort: string;
  customers: number;
  /** Share still ordering in month N after their first, as percentages. */
  retention: (number | null)[];
};

/**
 * Monthly acquisition cohorts with repeat-purchase retention.
 *
 * `periods` is how many months after acquisition to report. A cell is null
 * rather than 0 when that month has not happened yet for the cohort — a cohort
 * acquired last month has not had six months to come back, and showing 0%
 * would read as catastrophic churn instead of "not yet known".
 */
export function buildCohorts(
  orders: { userId: string; createdAt: Date }[],
  periods = 6,
  now = new Date(),
): CohortRow[] {
  const monthKey = (d: Date) => d.toISOString().slice(0, 7);
  const monthIndex = (d: Date) => d.getUTCFullYear() * 12 + d.getUTCMonth();

  const firstOrder = new Map<string, Date>();
  for (const o of orders) {
    const seen = firstOrder.get(o.userId);
    if (!seen || o.createdAt.getTime() < seen.getTime()) firstOrder.set(o.userId, o.createdAt);
  }

  const cohortMembers = new Map<string, Set<string>>();
  for (const [userId, first] of firstOrder) {
    const key = monthKey(first);
    const set = cohortMembers.get(key) ?? new Set<string>();
    set.add(userId);
    cohortMembers.set(key, set);
  }

  // active[cohort][offset] = users from that cohort who ordered `offset` months on.
  const active = new Map<string, Map<number, Set<string>>>();
  for (const o of orders) {
    const first = firstOrder.get(o.userId);
    if (!first) continue;
    const key = monthKey(first);
    const offset = monthIndex(o.createdAt) - monthIndex(first);
    if (offset < 0 || offset > periods) continue;
    const byOffset = active.get(key) ?? new Map<number, Set<string>>();
    const set = byOffset.get(offset) ?? new Set<string>();
    set.add(o.userId);
    byOffset.set(offset, set);
    active.set(key, byOffset);
  }

  const nowIndex = monthIndex(now);
  return [...cohortMembers.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([cohort, members]) => {
      const cohortStart = new Date(`${cohort}-01T00:00:00.000Z`);
      const elapsed = nowIndex - monthIndex(cohortStart);
      const byOffset = active.get(cohort);
      const retention = Array.from({ length: periods + 1 }, (_, offset) => {
        if (offset > elapsed) return null; // hasn't happened yet
        const count = byOffset?.get(offset)?.size ?? 0;
        return Math.round((count / members.size) * 1000) / 10;
      });
      return { cohort, customers: members.size, retention };
    });
}

export type Breakdown = { key: string; label: string; revenue: number; orders: number; units: number };

/** Rank a keyed breakdown by revenue, keeping the top `limit`. */
export function rankBreakdown(rows: Breakdown[], limit = 10): Breakdown[] {
  return [...rows].sort((a, b) => b.revenue - a.revenue).slice(0, limit);
}

export type PaymentHealth = {
  attempts: number;
  succeeded: number;
  failed: number;
  abandoned: number;
  successRatePct: number | null;
  byMethod: { method: string; attempts: number; succeeded: number; successRatePct: number | null }[];
};

/**
 * Payment reliability.
 *
 * "Abandoned" is deliberately separate from "failed": an intent still sitting
 * at `created` means the shopper walked away, which is a UX problem, whereas a
 * `failed` intent means the gateway or the bank declined — a different team's
 * problem entirely, and conflating them hides both.
 */
export function paymentHealth(
  intents: { status: string; method: string | null }[],
): PaymentHealth {
  const attempts = intents.length;
  const succeeded = intents.filter((i) => i.status === "paid" || i.status === "consumed").length;
  const failed = intents.filter((i) => i.status === "failed").length;
  const abandoned = intents.filter((i) => i.status === "created").length;

  const methods = new Map<string, { attempts: number; succeeded: number }>();
  for (const i of intents) {
    const method = i.method ?? "unknown";
    const row = methods.get(method) ?? { attempts: 0, succeeded: 0 };
    row.attempts += 1;
    if (i.status === "paid" || i.status === "consumed") row.succeeded += 1;
    methods.set(method, row);
  }

  return {
    attempts,
    succeeded,
    failed,
    abandoned,
    successRatePct: attempts === 0 ? null : Math.round((succeeded / attempts) * 1000) / 10,
    byMethod: [...methods.entries()]
      .map(([method, r]) => ({
        method,
        attempts: r.attempts,
        succeeded: r.succeeded,
        successRatePct: r.attempts === 0 ? null : Math.round((r.succeeded / r.attempts) * 1000) / 10,
      }))
      .sort((a, b) => b.attempts - a.attempts),
  };
}

/** Serialise a dataset to CSV, quoting anything that could break a cell. */
export function toCsv(rows: Record<string, unknown>[]): string {
  if (rows.length === 0) return "";
  const headers = Object.keys(rows[0] as Record<string, unknown>);
  const escape = (v: unknown) => {
    const s = v === null || v === undefined ? "" : String(v);
    // A leading =, +, - or @ makes Excel treat the cell as a formula, which is
    // how CSV exports turn into an injection vector on someone's laptop.
    const guarded = /^[=+\-@]/.test(s) ? `'${s}` : s;
    return /[",\n]/.test(guarded) ? `"${guarded.replace(/"/g, '""')}"` : guarded;
  };
  return [
    headers.join(","),
    ...rows.map((r) => headers.map((h) => escape(r[h])).join(",")),
  ].join("\n");
}
