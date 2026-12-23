import type { PricePoint } from "@/lib/data/catalog";
import {
  analysePriceHistory,
  priceTicks,
  significantMoves,
  sliceByRange,
} from "@/lib/data/price-analytics";
import { describe, expect, it } from "vitest";

/** Build a monthly series from bare prices; labels only need to be distinct. */
const series = (...prices: number[]): PricePoint[] =>
  prices.map((price, i) => ({
    t: `M${i + 1}`,
    price,
    iso: new Date(Date.UTC(2026, i, 1)).toISOString(),
  }));

describe("analysePriceHistory", () => {
  it("returns null for a series too short to show a trend", () => {
    expect(analysePriceHistory([])).toBeNull();
    expect(analysePriceHistory(series(100))).toBeNull();
  });

  it("reports the range and the average", () => {
    const a = analysePriceHistory(series(100, 200, 300));
    expect(a?.min).toBe(100);
    expect(a?.max).toBe(300);
    expect(a?.average).toBe(200);
    expect(a?.current).toBe(300);
  });

  it("places the current price within its own range", () => {
    expect(analysePriceHistory(series(100, 300, 200))?.position).toBe(50);
    expect(analysePriceHistory(series(300, 200, 100))?.position).toBe(0);
    expect(analysePriceHistory(series(100, 200, 300))?.position).toBe(100);
  });

  it("calls a flat series the middle rather than dividing by zero", () => {
    const a = analysePriceHistory(series(500, 500, 500));
    expect(a?.position).toBe(50);
    expect(a?.vsAverage).toBe(0);
    expect(Number.isFinite(a?.position ?? Number.NaN)).toBe(true);
  });

  it("measures the trend across the window", () => {
    expect(analysePriceHistory(series(100, 90, 80))?.trend).toBeCloseTo(-20);
    expect(analysePriceHistory(series(100, 110, 125))?.trend).toBeCloseTo(25);
  });

  it("computes the discount against list price, and omits it when there is none", () => {
    expect(analysePriceHistory(series(100, 80), { mrp: 100 })?.offMrp).toBeCloseTo(20);
    // A list price at or below the current price is not a discount.
    expect(analysePriceHistory(series(100, 120), { mrp: 100 })?.offMrp).toBeNull();
    expect(analysePriceHistory(series(100, 80))?.offMrp).toBeNull();
  });

  describe("verdict", () => {
    it("calls out an all-time low", () => {
      const a = analysePriceHistory(series(300, 200, 100));
      expect(a?.verdict.tone).toBe("great");
      expect(a?.verdict.headline).toBe("Lowest price yet");
    });

    it("warns when the price is near its peak", () => {
      const a = analysePriceHistory(series(100, 120, 195, 200));
      expect(a?.verdict.tone).toBe("poor");
    });

    it("rates the lower half of the range as a good price", () => {
      // 145 sits 45% up a 100–200 range.
      expect(analysePriceHistory(series(100, 200, 145))?.verdict.tone).toBe("good");
    });

    it("is neutral in the upper-middle of the range", () => {
      // 165 sits 65% up the same range — no real saving.
      expect(analysePriceHistory(series(100, 200, 165))?.verdict.tone).toBe("fair");
    });
  });

  it("counts volatility from month-on-month moves", () => {
    // A perfectly flat series cannot be volatile.
    expect(analysePriceHistory(series(100, 100, 100))?.volatility).toBe(0);
    // 100 → 110 → 99 is +10% then -10%.
    expect(analysePriceHistory(series(100, 110, 99))?.volatility).toBeCloseTo(10);
  });
});

describe("sliceByRange", () => {
  const twelve = series(1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12);

  it("keeps everything when no window is given", () => {
    expect(sliceByRange(twelve, null)).toHaveLength(12);
  });

  it("takes the most recent points, not the oldest", () => {
    const last3 = sliceByRange(twelve, 3);
    expect(last3).toHaveLength(4); // 3 months spans 4 monthly readings
    expect(last3[last3.length - 1].price).toBe(12);
  });

  it("never returns fewer points than the series has", () => {
    expect(sliceByRange(series(5, 6), 12)).toHaveLength(2);
  });
});

describe("significantMoves", () => {
  it("ignores moves under the 5% threshold", () => {
    expect(significantMoves(series(100, 102, 104))).toEqual([]);
  });

  it("captures drops and rises with their direction", () => {
    const moves = significantMoves(series(100, 80, 120));
    expect(moves).toHaveLength(2);
    // Newest first.
    expect(moves[0].pct).toBeCloseTo(50);
    expect(moves[1].delta).toBe(-20);
  });

  it("cannot divide by a zero previous price", () => {
    expect(() => significantMoves(series(0, 100))).not.toThrow();
    expect(significantMoves(series(0, 100))).toEqual([]);
  });
});

describe("priceTicks", () => {
  it("produces round, readable steps", () => {
    const ticks = priceTicks(0, 1000, 4);
    expect(ticks.length).toBeGreaterThan(1);
    // Every tick lands on a clean multiple, not an arbitrary fraction.
    expect(ticks.every((t) => t % 100 === 0)).toBe(true);
  });

  it("stays inside the range it was given", () => {
    const ticks = priceTicks(120, 880, 4);
    expect(Math.min(...ticks)).toBeGreaterThanOrEqual(120);
    expect(Math.max(...ticks)).toBeLessThanOrEqual(880);
  });

  it("degrades safely on a zero-width or invalid range", () => {
    expect(priceTicks(500, 500)).toEqual([500]);
    expect(priceTicks(Number.NaN, 10)).toHaveLength(1);
  });
});
