import { describe, expect, it } from "vitest";
import { cn, discountPct, formatCompact, formatINR } from "./utils";

describe("storefront utils (shared from @cognibazaar/ui)", () => {
  it("cn resolves conflicting Tailwind utilities last-wins", () => {
    expect(cn("p-2", "p-4")).toBe("p-4");
    expect(cn("text-white", undefined, null, "bg-black")).toBe("text-white bg-black");
  });

  it("formats INR prices without decimals", () => {
    expect(formatINR(2499)).toContain("₹");
    expect(formatINR(2499)).toContain("2,499");
  });

  it("formatCompact shortens large counts", () => {
    expect(formatCompact(12000)).toMatch(/12\s?K/);
  });

  it("discountPct computes a clamped percentage", () => {
    expect(discountPct(1000, 750)).toBe(25);
    expect(discountPct(1000, 1200)).toBe(0); // price above MRP → no discount
    expect(discountPct(0, 100)).toBe(0); // guards divide-by-zero
  });
});
