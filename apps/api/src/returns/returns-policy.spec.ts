import {
  DEFAULT_RETURNS_POLICY,
  type ReturnsPolicy,
  canActorTransition,
  canTransition,
  checkEligibility,
  isClosed,
  normaliseReturnsPolicy,
  returnStatusLabel,
  windowEndsAt,
} from "./returns-policy";

const POLICY: ReturnsPolicy = DEFAULT_RETURNS_POLICY;
const DELIVERED = new Date("2026-08-01T17:00:00.000Z");

function eligibility(overrides: Partial<Parameters<typeof checkEligibility>[0]> = {}) {
  return checkEligibility({
    type: "return",
    reason: "changed_mind",
    orderStatus: "delivered",
    deliveredAt: DELIVERED,
    now: new Date("2026-08-03T10:00:00.000Z"),
    policy: POLICY,
    ...overrides,
  });
}

describe("windowEndsAt", () => {
  it("ends at the close of the final day, not the delivery clock time", () => {
    // A parcel delivered at 17:00 would otherwise get a shorter last day than one
    // delivered at 09:00, which is arbitrary to whoever it happens to.
    const end = windowEndsAt(DELIVERED, "return", POLICY);
    expect(end.getHours()).toBe(23);
    expect(end.getMinutes()).toBe(59);
  });

  it("uses the replacement window for replacements", () => {
    const policy = { ...POLICY, returnWindowDays: 30, replacementWindowDays: 2 };
    const ret = windowEndsAt(DELIVERED, "return", policy);
    const rep = windowEndsAt(DELIVERED, "replacement", policy);
    expect(rep.getTime()).toBeLessThan(ret.getTime());
  });
});

describe("checkEligibility", () => {
  it("allows a return inside the window", () => {
    const result = eligibility();
    expect(result.eligible).toBe(true);
  });

  it("refuses an item that has not arrived", () => {
    const result = eligibility({ orderStatus: "shipped", deliveredAt: null });
    expect(result).toEqual({
      eligible: false,
      reason: "This item has not been delivered yet. Returns open once it arrives.",
    });
  });

  it("refuses a cancelled order with its own explanation", () => {
    const result = eligibility({ orderStatus: "cancelled", deliveredAt: null });
    expect(result.eligible).toBe(false);
    if (!result.eligible) expect(result.reason).toContain("cancelled");
  });

  it("refuses once the window has closed", () => {
    const result = eligibility({ now: new Date("2026-09-01T10:00:00.000Z") });
    expect(result.eligible).toBe(false);
    if (!result.eligible) expect(result.reason).toContain("window");
  });

  it("still accepts a damaged item after the window closes", () => {
    // Refusing a seller-fault return on a technicality costs more than the item.
    const result = eligibility({
      reason: "damaged",
      now: new Date("2026-12-01T10:00:00.000Z"),
    });
    expect(result.eligible).toBe(true);
  });

  it("still accepts a damaged item in a non-returnable category", () => {
    const result = eligibility({ reason: "defective", categorySlug: "grocery" });
    expect(result.eligible).toBe(true);
  });

  it("refuses a change of mind in a non-returnable category", () => {
    const result = eligibility({ reason: "changed_mind", categorySlug: "grocery" });
    expect(result.eligible).toBe(false);
    if (!result.eligible) expect(result.reason).toContain("category");
  });

  it("reports an already-open request before anything else", () => {
    // The most actionable message has to win: "you already have one open" is
    // useful, "this category is non-returnable" in the same breath is not.
    const result = eligibility({
      existingStatus: "approved",
      categorySlug: "grocery",
      now: new Date("2026-12-01T10:00:00.000Z"),
    });
    expect(result).toEqual({
      eligible: false,
      reason: "A request for this item is already open.",
    });
  });

  it("allows a fresh request once the previous one is closed", () => {
    for (const status of ["rejected", "cancelled", "refunded", "replaced"] as const) {
      expect({ status, eligible: eligibility({ existingStatus: status }).eligible }).toEqual({
        status,
        eligible: true,
      });
    }
  });

  it("treats the final moment of the window as inside it", () => {
    const ends = windowEndsAt(DELIVERED, "return", POLICY);
    expect(eligibility({ now: ends }).eligible).toBe(true);
    expect(eligibility({ now: new Date(ends.getTime() + 1) }).eligible).toBe(false);
  });
});

describe("normaliseReturnsPolicy", () => {
  it("fills in everything absent", () => {
    expect(normaliseReturnsPolicy({})).toEqual(DEFAULT_RETURNS_POLICY);
    expect(normaliseReturnsPolicy(null)).toEqual(DEFAULT_RETURNS_POLICY);
    expect(normaliseReturnsPolicy(undefined)).toEqual(DEFAULT_RETURNS_POLICY);
  });

  it("rejects nonsense window values rather than storing them", () => {
    // A negative or non-numeric window would silently close returns for everyone.
    const policy = normaliseReturnsPolicy({ returnWindowDays: -5, replacementWindowDays: "ten" });
    expect(policy.returnWindowDays).toBe(DEFAULT_RETURNS_POLICY.returnWindowDays);
    expect(policy.replacementWindowDays).toBe(DEFAULT_RETURNS_POLICY.replacementWindowDays);
  });

  it("accepts a zero-day window, which is a real choice", () => {
    expect(normaliseReturnsPolicy({ returnWindowDays: 0 }).returnWindowDays).toBe(0);
  });

  it("drops reasons it does not recognise", () => {
    const policy = normaliseReturnsPolicy({ alwaysAcceptedReasons: ["damaged", "made_up"] });
    expect(policy.alwaysAcceptedReasons).toEqual(["damaged"]);
  });
});

describe("canTransition", () => {
  it("permits the normal path", () => {
    expect(canTransition("requested", "approved")).toBe(true);
    expect(canTransition("approved", "in_transit")).toBe(true);
    expect(canTransition("in_transit", "received")).toBe(true);
    expect(canTransition("received", "refunded")).toBe(true);
    expect(canTransition("received", "replaced")).toBe(true);
  });

  it("refuses to reopen a settled request", () => {
    for (const from of ["rejected", "refunded", "replaced", "cancelled"] as const) {
      expect({ from, ok: canTransition(from, "approved") }).toEqual({ from, ok: false });
    }
  });

  it("refuses to skip the middle of the flow", () => {
    // Marking something refunded before it came back is how money leaves without
    // goods returning.
    expect(canTransition("requested", "refunded")).toBe(false);
    expect(canTransition("approved", "refunded")).toBe(false);
  });
});

describe("canActorTransition", () => {
  it("lets a customer withdraw and nothing else", () => {
    expect(canActorTransition("customer", "cancelled")).toBe(true);
    expect(canActorTransition("customer", "approved")).toBe(false);
    expect(canActorTransition("customer", "refunded")).toBe(false);
  });

  it("stops a seller marking money as refunded", () => {
    // The refund is the platform's ledger entry, not the merchant's to declare.
    expect(canActorTransition("seller", "refunded")).toBe(false);
    expect(canActorTransition("seller", "approved")).toBe(true);
    expect(canActorTransition("seller", "received")).toBe(true);
  });

  it("lets an admin do anything", () => {
    expect(canActorTransition("admin", "refunded")).toBe(true);
    expect(canActorTransition("admin", "rejected")).toBe(true);
  });
});

describe("isClosed / returnStatusLabel", () => {
  it("knows which states are terminal", () => {
    expect(isClosed("refunded")).toBe(true);
    expect(isClosed("requested")).toBe(false);
    expect(isClosed("in_transit")).toBe(false);
  });

  it("labels every status in plain words", () => {
    expect(returnStatusLabel("in_transit")).toBe("On its way back");
    expect(returnStatusLabel("requested")).toBe("Requested");
    expect(returnStatusLabel("anything-new")).toBe("anything-new");
  });
});
