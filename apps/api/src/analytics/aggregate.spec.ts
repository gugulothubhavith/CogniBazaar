import {
  bucketByDay,
  buildCohorts,
  buildFunnel,
  dayRange,
  delta,
  paymentHealth,
  rankBreakdown,
  toCsv,
  totalsFrom,
} from "./aggregate";

const d = (iso: string) => new Date(iso);

describe("dayRange", () => {
  it("is inclusive of both ends", () => {
    expect(dayRange(d("2026-08-01T00:00:00Z"), d("2026-08-03T23:59:59Z"))).toEqual([
      "2026-08-01",
      "2026-08-02",
      "2026-08-03",
    ]);
  });

  it("returns a single day when from and to are the same day", () => {
    expect(dayRange(d("2026-08-01T09:00:00Z"), d("2026-08-01T22:00:00Z"))).toEqual(["2026-08-01"]);
  });

  it("returns nothing for an inverted range instead of looping forever", () => {
    expect(dayRange(d("2026-08-05T00:00:00Z"), d("2026-08-01T00:00:00Z"))).toEqual([]);
  });

  it("crosses a month boundary", () => {
    expect(dayRange(d("2026-01-30T00:00:00Z"), d("2026-02-02T00:00:00Z"))).toEqual([
      "2026-01-30",
      "2026-01-31",
      "2026-02-01",
      "2026-02-02",
    ]);
  });
});

describe("bucketByDay", () => {
  const from = d("2026-08-01T00:00:00Z");
  const to = d("2026-08-04T23:59:59Z");

  it("emits a dense series, including days with no sales", () => {
    const out = bucketByDay(
      [
        { total: 100, createdAt: d("2026-08-01T10:00:00Z") },
        { total: 250, createdAt: d("2026-08-03T10:00:00Z") },
      ],
      from,
      to,
    );
    // A missing day must render as zero, not vanish — a gap would draw as a
    // straight line between neighbours and read as steady trade.
    expect(out.map((b) => b.date)).toEqual(["2026-08-01", "2026-08-02", "2026-08-03", "2026-08-04"]);
    expect(out.map((b) => b.revenue)).toEqual([100, 0, 250, 0]);
    expect(out.map((b) => b.orders)).toEqual([1, 0, 1, 0]);
  });

  it("sums multiple orders landing on the same day", () => {
    const out = bucketByDay(
      [
        { total: 100, createdAt: d("2026-08-02T01:00:00Z") },
        { total: 40, createdAt: d("2026-08-02T23:00:00Z") },
      ],
      from,
      to,
    );
    expect(out[1]).toEqual({ date: "2026-08-02", revenue: 140, orders: 2 });
  });

  it("drops orders outside the window rather than folding them into an edge", () => {
    const out = bucketByDay(
      [
        { total: 999, createdAt: d("2026-07-20T10:00:00Z") },
        { total: 999, createdAt: d("2026-09-01T10:00:00Z") },
        { total: 10, createdAt: d("2026-08-02T10:00:00Z") },
      ],
      from,
      to,
    );
    expect(out.reduce((n, b) => n + b.revenue, 0)).toBe(10);
  });
});

describe("delta", () => {
  it("computes percentage change to one decimal", () => {
    expect(delta(150, 100)).toBe(50);
    expect(delta(75, 100)).toBe(-25);
    expect(delta(101, 99)).toBe(2);
  });

  it("returns null rather than infinity when there is no base", () => {
    // "+∞%" next to a KPI is noise; the honest answer is that there is no
    // comparison to make.
    expect(delta(500, 0)).toBeNull();
  });

  it("reports zero change as zero, not null", () => {
    expect(delta(100, 100)).toBe(0);
  });
});

describe("totalsFrom", () => {
  it("computes revenue, AOV and distinct customers", () => {
    expect(
      totalsFrom([
        { total: 100, userId: "a" },
        { total: 300, userId: "b" },
        { total: 200, userId: "a" },
      ]),
    ).toEqual({ revenue: 600, orders: 3, aov: 200, customers: 2 });
  });

  it("does not divide by zero on an empty period", () => {
    expect(totalsFrom([])).toEqual({ revenue: 0, orders: 0, aov: 0, customers: 0 });
  });
});

describe("buildFunnel", () => {
  it("expresses every step as a share of checkouts started", () => {
    const steps = buildFunnel({
      intentsCreated: 200,
      intentsPaid: 150,
      ordersPlaced: 148,
      ordersDelivered: 120,
    });
    expect(steps.map((s) => s.ratePct)).toEqual([100, 75, 74, 60]);
  });

  it("returns null rates instead of NaN when nothing started", () => {
    const steps = buildFunnel({
      intentsCreated: 0,
      intentsPaid: 0,
      ordersPlaced: 0,
      ordersDelivered: 0,
    });
    expect(steps.every((s) => s.ratePct === null)).toBe(true);
  });
});

describe("buildCohorts", () => {
  const now = d("2026-08-15T00:00:00Z");

  it("groups customers by the month of their first order", () => {
    const rows = buildCohorts(
      [
        { userId: "a", createdAt: d("2026-06-02T00:00:00Z") },
        { userId: "b", createdAt: d("2026-06-20T00:00:00Z") },
        { userId: "c", createdAt: d("2026-07-05T00:00:00Z") },
      ],
      3,
      now,
    );
    expect(rows.map((r) => [r.cohort, r.customers])).toEqual([
      ["2026-06", 2],
      ["2026-07", 1],
    ]);
  });

  it("counts a returning customer in their original cohort", () => {
    const rows = buildCohorts(
      [
        { userId: "a", createdAt: d("2026-06-02T00:00:00Z") },
        // Same person, two months later — retention for the June cohort, not a
        // new August customer.
        { userId: "a", createdAt: d("2026-08-02T00:00:00Z") },
      ],
      3,
      now,
    );
    expect(rows).toHaveLength(1);
    expect(rows[0]?.cohort).toBe("2026-06");
    expect(rows[0]?.retention[0]).toBe(100);
    expect(rows[0]?.retention[1]).toBe(0);
    expect(rows[0]?.retention[2]).toBe(100);
  });

  it("leaves future months null rather than reporting 0% churn", () => {
    // A cohort acquired this month has not had six months to come back.
    const rows = buildCohorts([{ userId: "a", createdAt: d("2026-08-01T00:00:00Z") }], 6, now);
    const retention = rows[0]?.retention ?? [];
    expect(retention[0]).toBe(100);
    expect(retention.slice(1).every((v) => v === null)).toBe(true);
  });

  it("handles an empty dataset", () => {
    expect(buildCohorts([], 6, now)).toEqual([]);
  });
});

describe("rankBreakdown", () => {
  it("sorts by revenue and applies the limit", () => {
    const rows = [
      { key: "a", label: "A", revenue: 10, orders: 1, units: 1 },
      { key: "b", label: "B", revenue: 90, orders: 1, units: 1 },
      { key: "c", label: "C", revenue: 50, orders: 1, units: 1 },
    ];
    expect(rankBreakdown(rows, 2).map((r) => r.key)).toEqual(["b", "c"]);
  });

  it("does not mutate the input array", () => {
    const rows = [
      { key: "a", label: "A", revenue: 10, orders: 1, units: 1 },
      { key: "b", label: "B", revenue: 90, orders: 1, units: 1 },
    ];
    rankBreakdown(rows);
    expect(rows.map((r) => r.key)).toEqual(["a", "b"]);
  });
});

describe("paymentHealth", () => {
  it("separates declines from abandonment", () => {
    // These are different problems owned by different people: a decline is the
    // gateway's, an abandonment is the checkout UX's.
    const out = paymentHealth([
      { status: "paid", method: "upi" },
      { status: "consumed", method: "upi" },
      { status: "failed", method: "card" },
      { status: "created", method: null },
    ]);
    expect(out).toMatchObject({ attempts: 4, succeeded: 2, failed: 1, abandoned: 1, successRatePct: 50 });
  });

  it("counts a consumed intent as a success", () => {
    // "consumed" means paid and already turned into an order.
    const out = paymentHealth([{ status: "consumed", method: "card" }]);
    expect(out.succeeded).toBe(1);
    expect(out.successRatePct).toBe(100);
  });

  it("breaks down by method, labelling unknown methods", () => {
    const out = paymentHealth([
      { status: "paid", method: "upi" },
      { status: "failed", method: "upi" },
      { status: "paid", method: null },
    ]);
    expect(out.byMethod[0]).toEqual({ method: "upi", attempts: 2, succeeded: 1, successRatePct: 50 });
    expect(out.byMethod.find((m) => m.method === "unknown")?.attempts).toBe(1);
  });

  it("returns a null rate rather than NaN with no attempts", () => {
    expect(paymentHealth([]).successRatePct).toBeNull();
  });
});

describe("toCsv", () => {
  it("emits a header row and values", () => {
    expect(toCsv([{ date: "2026-08-01", revenue: 100 }])).toBe("date,revenue\n2026-08-01,100");
  });

  it("quotes values containing commas, quotes or newlines", () => {
    expect(toCsv([{ label: 'Smith, "Bob"' }])).toBe('label\n"Smith, ""Bob"""');
  });

  it("neutralises formula injection", () => {
    // A product title starting with = would execute as a formula when the
    // export is opened in a spreadsheet.
    expect(toCsv([{ label: "=cmd|'/c calc'!A1" }])).toContain("'=cmd");
  });

  it("returns an empty string for no rows", () => {
    expect(toCsv([])).toBe("");
  });
});
