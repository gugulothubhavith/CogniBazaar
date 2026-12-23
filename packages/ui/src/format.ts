/**
 * Shared formatters used across the CogniBazaar storefront and admin.
 *
 * INR currency + compact notation match the marketplace's India-first pricing;
 * keeping them here means the web and admin apps render money identically.
 */

const inr = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

const compact = new Intl.NumberFormat("en-IN", {
  notation: "compact",
  maximumFractionDigits: 1,
});

/** Format an amount as Indian Rupees with no fractional digits (e.g. ₹1,29,999). */
export function formatINR(amount: number) {
  return inr.format(amount);
}

/** Compact notation for large counts (e.g. 12.3K, 4.5L). */
export function formatCompact(n: number) {
  return compact.format(n);
}

const inrCompact = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  notation: "compact",
  maximumFractionDigits: 1,
});

/**
 * Below this, the full figure is printed. Above it, lakh/crore notation is.
 *
 * The threshold is a lakh rather than zero because en-IN compact rounds hard at
 * the low end — ₹99,999 formats as "₹1L", which overstates the number to the
 * person reading it. Under a lakh the full figure is at most eight characters
 * and fits a KPI tile anyway, so there is nothing to buy by compacting it.
 */
const COMPACT_FROM = 100_000;

/**
 * Money for a dashboard tile: exact when it fits, lakh/crore when it would not.
 *
 * KPI tiles are a fixed, narrow box — roughly 122px of text on a 390px phone in
 * a two-column grid. `formatINR` on a real inventory figure produced
 * "₹5,24,40,250", which needs 165px and spilled out over the tile's border.
 * This renders that as "₹5.2Cr".
 *
 * Always pair it with the exact value in a `title` so the precise figure is
 * still one hover (or one screen reader) away — a dashboard that only ever
 * shows a rounded number is not auditable.
 */
export function formatCompactINR(amount: number) {
  return Math.abs(amount) >= COMPACT_FROM ? inrCompact.format(amount) : inr.format(amount);
}

/** Percentage discount of `price` against `mrp`, clamped at 0 for non-discounts. */
export function discountPct(mrp: number, price: number) {
  if (mrp <= 0 || price >= mrp) return 0;
  return Math.round(((mrp - price) / mrp) * 100);
}

/** Short, human date (e.g. 19 Jun 2026) in the en-IN locale. */
export function formatDate(iso: string | Date) {
  return new Date(iso).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}
