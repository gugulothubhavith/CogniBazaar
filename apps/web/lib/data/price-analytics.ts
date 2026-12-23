import type { PricePoint } from "@/lib/data/catalog";

/**
 * Price-history analysis.
 *
 * The storefront's central claim is that a discount here is provable, so the
 * chart has to do more than draw a line: it has to answer "is this actually a
 * good price?" with numbers the shopper can check.
 *
 * Everything here is pure — no dates from `Date.now()`, no formatting, no React
 * — so each answer can be unit-tested against a fixed series.
 */

export type RangeKey = "1m" | "3m" | "6m" | "1y" | "all";

export const RANGES: { key: RangeKey; label: string; months: number | null }[] = [
  { key: "1m", label: "1M", months: 1 },
  { key: "3m", label: "3M", months: 3 },
  { key: "6m", label: "6M", months: 6 },
  { key: "1y", label: "1Y", months: 12 },
  { key: "all", label: "All", months: null },
];

/** A price change worth annotating, as a share of the previous price. */
const SIGNIFICANT_MOVE = 0.05;

export type PriceMove = {
  index: number;
  point: PricePoint;
  /** Signed change from the previous point, in rupees. */
  delta: number;
  /** Signed change as a percentage of the previous price. */
  pct: number;
};

export type Verdict = {
  tone: "great" | "good" | "fair" | "poor";
  headline: string;
  detail: string;
};

export type PriceAnalysis = {
  points: PricePoint[];
  current: number;
  min: number;
  max: number;
  average: number;
  /** Where the current price sits in the range: 0 = the lowest ever, 100 = the highest. */
  position: number;
  /** Current price against the mean, as a signed percentage. */
  vsAverage: number;
  /** Change across the whole window, as a signed percentage. */
  trend: number;
  /** Mean absolute month-on-month move, as a percentage — how twitchy the price is. */
  volatility: number;
  /** Number of points that moved more than the significance threshold. */
  changes: number;
  lowIndex: number;
  highIndex: number;
  /** Moves large enough to be worth marking on the chart. */
  moves: PriceMove[];
  /** Discount against list price, if an MRP was supplied. */
  offMrp: number | null;
  verdict: Verdict;
};

/** The last `months` of history, or everything. Always keeps at least two points. */
export function sliceByRange(history: PricePoint[], months: number | null): PricePoint[] {
  if (months === null || history.length <= 2) return history;
  // The series is monthly, so a month window is a point window — no clock
  // reading, which keeps this deterministic and testable.
  const wanted = months + 1;
  return history.length <= wanted ? history : history.slice(history.length - wanted);
}

/** Moves bigger than the significance threshold, newest first. */
export function significantMoves(points: PricePoint[]): PriceMove[] {
  const moves: PriceMove[] = [];
  for (let i = 1; i < points.length; i++) {
    const previous = points[i - 1].price;
    const delta = points[i].price - previous;
    if (previous <= 0 || Math.abs(delta) / previous < SIGNIFICANT_MOVE) continue;
    moves.push({ index: i, point: points[i], delta, pct: (delta / previous) * 100 });
  }
  return moves.reverse();
}

function verdictFor(position: number, vsAverage: number, isLowest: boolean): Verdict {
  if (isLowest) {
    return {
      tone: "great",
      headline: "Lowest price yet",
      detail: "This is the cheapest this product has been since we started tracking it.",
    };
  }
  if (position <= 20) {
    return {
      tone: "great",
      headline: "Near its lowest",
      detail: `Only ${Math.round(position)}% above the bottom of its range — a strong time to buy.`,
    };
  }
  if (position <= 50) {
    return {
      tone: "good",
      headline: "Below average",
      detail: `${Math.abs(vsAverage).toFixed(1)}% under the typical price for this product.`,
    };
  }
  if (position <= 80) {
    return {
      tone: "fair",
      headline: "Around the usual price",
      detail: "Roughly what this normally sells for. No special saving right now.",
    };
  }
  return {
    tone: "poor",
    headline: "Near its highest",
    detail: `${vsAverage.toFixed(1)}% above the average — it has been cheaper, and likely will be again.`,
  };
}

/**
 * Analyse a price series.
 *
 * Returns `null` for anything shorter than two points: a single price is not a
 * history, and drawing a chart from it would imply a trend that does not exist.
 */
export function analysePriceHistory(
  history: PricePoint[],
  options: { months?: number | null; mrp?: number } = {},
): PriceAnalysis | null {
  const points = sliceByRange(history, options.months ?? null);
  if (points.length < 2) return null;

  const prices = points.map((p) => p.price);
  const current = prices[prices.length - 1];
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  const average = prices.reduce((sum, p) => sum + p, 0) / prices.length;

  // A flat series has no range to sit in; call that the middle rather than
  // dividing by zero and reporting a nonsensical 0% or 100%.
  const spread = max - min;
  const position = spread === 0 ? 50 : ((current - min) / spread) * 100;

  const first = prices[0];
  const trend = first === 0 ? 0 : ((current - first) / first) * 100;

  let moveSum = 0;
  let changes = 0;
  for (let i = 1; i < prices.length; i++) {
    const previous = prices[i - 1];
    if (previous <= 0) continue;
    const pct = Math.abs((prices[i] - previous) / previous);
    moveSum += pct;
    if (pct >= SIGNIFICANT_MOVE) changes += 1;
  }
  const volatility = prices.length > 1 ? (moveSum / (prices.length - 1)) * 100 : 0;

  const offMrp =
    options.mrp && options.mrp > current ? ((options.mrp - current) / options.mrp) * 100 : null;

  return {
    points,
    current,
    min,
    max,
    average,
    position,
    vsAverage: average === 0 ? 0 : ((current - average) / average) * 100,
    trend,
    volatility,
    changes,
    lowIndex: prices.indexOf(min),
    highIndex: prices.indexOf(max),
    moves: significantMoves(points),
    offMrp,
    verdict: verdictFor(
      position,
      average === 0 ? 0 : ((current - average) / average) * 100,
      current === min,
    ),
  };
}

/**
 * Round, human-friendly gridline values spanning a price range.
 *
 * Axis labels at ₹35,712 / ₹41,908 are noise; this snaps them to a 1/2/5×10ⁿ
 * step so the reader can compare heights at a glance.
 */
export function priceTicks(min: number, max: number, count = 4): number[] {
  if (!Number.isFinite(min) || !Number.isFinite(max) || max <= min) return [min];
  const rawStep = (max - min) / count;
  const magnitude = 10 ** Math.floor(Math.log10(rawStep));
  const normalised = rawStep / magnitude;
  const step = (normalised >= 5 ? 5 : normalised >= 2 ? 2 : 1) * magnitude;

  const ticks: number[] = [];
  for (let v = Math.ceil(min / step) * step; v <= max; v += step) ticks.push(Math.round(v));
  return ticks.length > 0 ? ticks : [min, max];
}
