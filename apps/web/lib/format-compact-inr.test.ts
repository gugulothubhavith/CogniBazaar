import { describe, expect, it } from "vitest";
import { formatCompactINR, formatINR } from "./utils";

/**
 * KPI tiles are a fixed, narrow box — roughly 122px of text on a 390px phone in
 * a two-column grid. `formatINR(52440250)` produces "₹5,24,40,250", which needs
 * ~165px at the tile's type size and spilled over the card border.
 */
describe("formatCompactINR", () => {
  it("leaves figures under a lakh exact", () => {
    // en-IN compact rounds 99,999 to "1L", which overstates it — so anything
    // below the threshold must keep every digit.
    expect(formatCompactINR(99_999)).toBe(formatINR(99_999));
    expect(formatCompactINR(0)).toBe(formatINR(0));
    expect(formatCompactINR(999)).toBe(formatINR(999));
  });

  it("compacts lakhs and crores", () => {
    expect(formatCompactINR(100_000)).toMatch(/L$/);
    expect(formatCompactINR(52_440_250)).toMatch(/Cr$/);
    expect(formatCompactINR(1_234_567_890)).toMatch(/Cr$/);
  });

  it("keeps the rupee sign", () => {
    for (const n of [500, 100_000, 52_440_250]) {
      expect(formatCompactINR(n)).toContain("₹");
    }
  });

  it("stays short enough for a KPI tile", () => {
    // The tile fits roughly 13 characters at its type size. Anything longer is
    // what caused the original overflow.
    for (const n of [0, 999, 99_999, 100_000, 52_440_250, 1_234_567_890]) {
      expect(formatCompactINR(n).length).toBeLessThanOrEqual(13);
    }
  });

  it("handles negatives without losing the sign", () => {
    expect(formatCompactINR(-52_440_250)).toContain("-");
    expect(formatCompactINR(-52_440_250)).toMatch(/Cr$/);
  });
});
