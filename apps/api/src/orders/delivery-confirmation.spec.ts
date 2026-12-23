import {
  AUTO_CONFIRM_DAYS,
  awaitingConfirmation,
  effectiveDeliveredAt,
} from "./delivery-confirmation";

const CLAIMED = new Date("2026-08-01T10:00:00.000Z");
const CONFIRMED = new Date("2026-08-02T09:00:00.000Z");

const facts = (o: Partial<Parameters<typeof effectiveDeliveredAt>[0]> = {}) => ({
  deliveryConfirmedAt: null,
  deliveryClaimedAt: null,
  deliveredAt: null,
  ...o,
});

describe("effectiveDeliveredAt", () => {
  it("returns null for an order that has not been claimed", () => {
    expect(effectiveDeliveredAt(facts(), new Date())).toBeNull();
  });

  it("uses the customer's confirmation when there is one", () => {
    const result = effectiveDeliveredAt(
      facts({ deliveryClaimedAt: CLAIMED, deliveryConfirmedAt: CONFIRMED }),
      new Date("2026-08-10T00:00:00.000Z"),
    );
    expect(result).toEqual(CONFIRMED);
  });

  it("prefers the confirmation even when it is later than the auto-confirm point", () => {
    // The customer confirming late is still the customer confirming. Silently
    // substituting an earlier computed date would shorten their window.
    const late = new Date("2026-08-20T00:00:00.000Z");
    const result = effectiveDeliveredAt(
      facts({ deliveryClaimedAt: CLAIMED, deliveryConfirmedAt: late }),
      new Date("2026-08-21T00:00:00.000Z"),
    );
    expect(result).toEqual(late);
  });

  it("withholds a delivery date while the claim is still disputable", () => {
    // This gap is the point: the order shows as delivered in tracking, but the
    // return clock has not started, because the customer may yet say it never
    // arrived.
    const result = effectiveDeliveredAt(
      facts({ deliveryClaimedAt: CLAIMED }),
      new Date("2026-08-02T10:00:00.000Z"),
    );
    expect(result).toBeNull();
  });

  it("ripens an unconfirmed claim once the grace period passes", () => {
    // An unresponsive customer must not hold the order open forever, leaving the
    // seller unpaid and the window never started.
    const after = new Date(CLAIMED);
    after.setDate(after.getDate() + AUTO_CONFIRM_DAYS + 1);
    const result = effectiveDeliveredAt(facts({ deliveryClaimedAt: CLAIMED }), after);
    expect(result).not.toBeNull();
  });

  it("anchors a ripened claim to when it ripened, not to now", () => {
    // Anchoring to "now" would silently extend the return window every day the
    // customer stayed quiet.
    const muchLater = new Date("2026-12-01T00:00:00.000Z");
    const result = effectiveDeliveredAt(facts({ deliveryClaimedAt: CLAIMED }), muchLater);
    const expected = new Date(CLAIMED);
    expected.setDate(expected.getDate() + AUTO_CONFIRM_DAYS);
    expect(result).toEqual(expected);
  });

  it("honours a legacy direct timestamp", () => {
    // Orders delivered before the two-step flow existed carry deliveredAt only.
    const legacy = new Date("2026-07-01T00:00:00.000Z");
    expect(effectiveDeliveredAt(facts({ deliveredAt: legacy }), new Date())).toEqual(legacy);
  });

  it("respects a custom grace period", () => {
    const justAfterOneDay = new Date(CLAIMED);
    justAfterOneDay.setDate(justAfterOneDay.getDate() + 1);
    justAfterOneDay.setHours(justAfterOneDay.getHours() + 1);
    expect(effectiveDeliveredAt(facts({ deliveryClaimedAt: CLAIMED }), justAfterOneDay, 1)).not.toBeNull();
    expect(effectiveDeliveredAt(facts({ deliveryClaimedAt: CLAIMED }), justAfterOneDay, 7)).toBeNull();
  });
});

describe("awaitingConfirmation", () => {
  it("is true only during the disputable window", () => {
    expect(
      awaitingConfirmation(facts({ deliveryClaimedAt: CLAIMED }), new Date("2026-08-02T00:00:00.000Z")),
    ).toBe(true);
  });

  it("is false once the customer has confirmed", () => {
    expect(
      awaitingConfirmation(
        facts({ deliveryClaimedAt: CLAIMED, deliveryConfirmedAt: CONFIRMED }),
        new Date("2026-08-02T10:00:00.000Z"),
      ),
    ).toBe(false);
  });

  it("is false once the claim has ripened on its own", () => {
    const after = new Date(CLAIMED);
    after.setDate(after.getDate() + AUTO_CONFIRM_DAYS + 1);
    expect(awaitingConfirmation(facts({ deliveryClaimedAt: CLAIMED }), after)).toBe(false);
  });

  it("is false for an order nobody has claimed", () => {
    expect(awaitingConfirmation(facts(), new Date())).toBe(false);
  });
});
