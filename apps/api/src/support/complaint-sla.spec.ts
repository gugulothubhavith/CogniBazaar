import {
  canSeeMessage,
  canTransition,
  isReopen,
  partyFor,
  slaDueAt,
  slaHoursFor,
  slaState,
} from "./complaint-sla";

const at = (iso: string) => new Date(iso);
const OPENED = at("2026-08-17T10:00:00Z");

describe("SLA windows", () => {
  it("gives urgent complaints the tightest window", () => {
    expect(slaHoursFor("urgent")).toBeLessThan(slaHoursFor("high"));
    expect(slaHoursFor("high")).toBeLessThan(slaHoursFor("medium"));
    expect(slaHoursFor("medium")).toBeLessThan(slaHoursFor("low"));
  });

  it("falls back to a day for an unrecognised priority", () => {
    // A priority added to the DTO but not here must not produce NaN hours,
    // which would make the due date Invalid Date and the SLA meaningless.
    expect(slaHoursFor("catastrophic")).toBe(24);
  });

  it("computes the due date from the opening time", () => {
    expect(slaDueAt("urgent", OPENED).toISOString()).toBe("2026-08-17T12:00:00.000Z");
    expect(slaDueAt("low", OPENED).toISOString()).toBe("2026-08-20T10:00:00.000Z");
  });
});

describe("slaState", () => {
  const base = { priority: "medium", slaDueAt: at("2026-08-18T10:00:00Z"), firstResponseAt: null };

  it("is pending while there is plenty of time left", () => {
    expect(slaState(base, at("2026-08-17T11:00:00Z")).status).toBe("pending");
  });

  it("flags at risk inside the last quarter of the window", () => {
    // 24h window, so at risk with under 6h to go.
    expect(slaState(base, at("2026-08-18T05:00:00Z")).status).toBe("at_risk");
  });

  it("scales at-risk to the priority rather than a fixed threshold", () => {
    // An urgent complaint has a 2h window, so 1h left is not yet at risk by a
    // fixed 6h rule but plainly is by its own.
    const urgent = {
      priority: "urgent",
      slaDueAt: at("2026-08-17T12:00:00Z"),
      firstResponseAt: null,
    };
    expect(slaState(urgent, at("2026-08-17T11:00:00Z")).status).toBe("pending");
    expect(slaState(urgent, at("2026-08-17T11:40:00Z")).status).toBe("at_risk");
  });

  it("breaches once the due date passes unanswered", () => {
    const s = slaState(base, at("2026-08-19T10:00:00Z"));
    expect(s.status).toBe("breached");
    expect(s.hoursRemaining).toBeLessThan(0);
  });

  it("records met when the first response landed in time", () => {
    expect(
      slaState({ ...base, firstResponseAt: at("2026-08-17T12:00:00Z") }, at("2026-08-25T00:00:00Z"))
        .status,
    ).toBe("met");
  });

  it("keeps the verdict settled once answered, however long it stays open", () => {
    // Without this the metric would flip from "met" to "breached" simply
    // because time passed, which would make it useless for reporting.
    const answered = { ...base, firstResponseAt: at("2026-08-17T12:00:00Z") };
    expect(slaState(answered, at("2027-01-01T00:00:00Z")).status).toBe("met");
  });

  it("records breached when the response came late", () => {
    expect(
      slaState({ ...base, firstResponseAt: at("2026-08-19T10:00:00Z") }).status,
    ).toBe("breached");
  });

  it("reports unknown rather than guessing when there is no due date", () => {
    expect(slaState({ ...base, slaDueAt: null }).status).toBe("unknown");
  });
});

describe("status transitions", () => {
  it("allows the ordinary forward path", () => {
    expect(canTransition("open", "in_progress")).toBe(true);
    expect(canTransition("in_progress", "resolved")).toBe(true);
    expect(canTransition("resolved", "closed")).toBe(true);
  });

  it("allows reopening from resolved and closed", () => {
    // A problem that came back must keep its history rather than forcing the
    // customer to raise a second complaint.
    expect(canTransition("resolved", "open")).toBe(true);
    expect(canTransition("closed", "open")).toBe(true);
    expect(isReopen("resolved", "open")).toBe(true);
    expect(isReopen("closed", "open")).toBe(true);
  });

  it("does not treat a forward move as a reopen", () => {
    expect(isReopen("open", "in_progress")).toBe(false);
    expect(isReopen("in_progress", "resolved")).toBe(false);
  });

  it("refuses to skip backwards into an intermediate state", () => {
    expect(canTransition("closed", "in_progress")).toBe(false);
    expect(canTransition("resolved", "in_progress")).toBe(false);
  });

  it("treats a no-op as allowed", () => {
    expect(canTransition("open", "open")).toBe(true);
  });

  it("rejects an unknown status", () => {
    expect(canTransition("open", "banana")).toBe(false);
    expect(canTransition("banana", "open")).toBe(false);
  });
});

describe("partyFor", () => {
  const complaint = { userId: "cust-1", sellerId: "seller-1" };

  it("identifies the customer who raised it", () => {
    expect(partyFor({ userId: "cust-1", role: "customer" }, complaint)).toBe("customer");
  });

  it("identifies the seller it was routed to", () => {
    expect(partyFor({ userId: "u9", role: "seller", sellerId: "seller-1" }, complaint)).toBe("seller");
  });

  it("treats staff as the platform regardless of ownership", () => {
    expect(partyFor({ userId: "staff-1", role: "admin" }, complaint)).toBe("admin");
  });

  it("refuses an unrelated customer", () => {
    // The check that stops someone reading another person's complaint by
    // guessing an id.
    expect(partyFor({ userId: "cust-2", role: "customer" }, complaint)).toBeNull();
  });

  it("refuses a different seller", () => {
    expect(partyFor({ userId: "u9", role: "seller", sellerId: "seller-2" }, complaint)).toBeNull();
  });

  it("refuses a seller on a complaint with no seller", () => {
    expect(
      partyFor({ userId: "u9", role: "seller", sellerId: "seller-1" }, { userId: "c", sellerId: null }),
    ).toBeNull();
  });
});

describe("message visibility", () => {
  it("shows ordinary messages to everyone party to the complaint", () => {
    for (const party of ["customer", "seller", "admin"] as const) {
      expect(canSeeMessage(party, { isInternal: false })).toBe(true);
    }
  });

  it("keeps internal notes to staff only", () => {
    expect(canSeeMessage("admin", { isInternal: true })).toBe(true);
    expect(canSeeMessage("seller", { isInternal: true })).toBe(false);
    expect(canSeeMessage("customer", { isInternal: true })).toBe(false);
  });
});
