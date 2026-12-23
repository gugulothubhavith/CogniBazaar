import { describe, expect, it } from "vitest";
import { cn, formatCompact, formatDate, formatINR } from "./cn";

describe("admin formatting helpers (shared from @cognibazaar/ui)", () => {
  it("cn merges and de-dupes conflicting Tailwind classes", () => {
    expect(cn("px-2", "px-4")).toBe("px-4");
    expect(cn("text-sm", false && "hidden", "font-bold")).toBe("text-sm font-bold");
  });

  it("formats INR with the rupee symbol and no decimals", () => {
    const out = formatINR(129999);
    expect(out).toContain("₹");
    expect(out).toContain("1,29,999");
    expect(out).not.toContain(".");
  });

  it("formats large numbers compactly", () => {
    expect(formatCompact(1500)).toMatch(/1\.5\s?K/);
  });

  it("formats an ISO date as a short en-IN date", () => {
    expect(formatDate("2026-06-19T00:00:00.000Z")).toMatch(/2026/);
  });
});
