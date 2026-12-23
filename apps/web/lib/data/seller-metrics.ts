import type { SellerOrder } from "@/lib/data/use-seller";

export const REVENUE_WEEKS = 8;
export const LOW_STOCK_THRESHOLD = 10;

/** Bucket the seller's accepted orders into weekly revenue points for the chart. */
export function weeklyRevenue(orders: SellerOrder[]): { label: string; value: number }[] {
  const now = new Date();
  // Start of the current week (Monday), local time.
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7));
  const buckets = Array.from({ length: REVENUE_WEEKS }, (_, i) => {
    const start = new Date(monday);
    start.setDate(start.getDate() - (REVENUE_WEEKS - 1 - i) * 7);
    return { start, value: 0 };
  });
  for (const o of orders) {
    if (o.status === "cancelled") continue;
    const t = new Date(o.createdAt).getTime();
    for (let i = buckets.length - 1; i >= 0; i--) {
      if (t >= buckets[i].start.getTime()) {
        buckets[i].value += o.total;
        break;
      }
    }
  }
  return buckets.map((b) => ({
    label: b.start.toLocaleDateString("en-IN", { day: "numeric", month: "short" }),
    value: b.value,
  }));
}
