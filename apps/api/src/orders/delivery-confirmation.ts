/**
 * When did an order actually arrive, for the purposes of the returns clock?
 *
 * Two parties have a view and neither can be trusted alone:
 *
 *  - The **seller** marks it delivered. They have an obvious incentive to do so
 *    early — it closes the order, releases the payout, and starts a clock that
 *    runs out on the customer. Taking that claim as fact would let a merchant
 *    burn someone's return window before the parcel arrived.
 *  - The **customer** confirms. But an unresponsive customer must not be able to
 *    hold an order open forever either, which would leave the seller unpaid and
 *    the return window permanently un-started.
 *
 * So: the confirmation is authoritative when it exists, and an unconfirmed claim
 * ripens into one after a grace period. Both sides get a bounded outcome.
 */

/** Days after a seller's claim before it counts as delivered on its own. */
export const AUTO_CONFIRM_DAYS = 3;

export type DeliveryFacts = {
  deliveryConfirmedAt: Date | null;
  deliveryClaimedAt: Date | null;
  /** Legacy column, populated directly before the two-step flow existed. */
  deliveredAt: Date | null;
};

/**
 * The effective delivery instant, or null if the order has not arrived yet.
 *
 * Returns null while a claim is still inside its grace period: the order shows
 * as delivered in tracking, but returns do not open until the customer agrees or
 * the grace elapses. That gap is deliberate — it is the window in which a
 * customer can say "no, it did not arrive".
 */
export function effectiveDeliveredAt(
  facts: DeliveryFacts,
  now: Date,
  autoConfirmDays: number = AUTO_CONFIRM_DAYS,
): Date | null {
  // The customer's word wins whenever it exists.
  if (facts.deliveryConfirmedAt) return facts.deliveryConfirmedAt;

  // Orders delivered before this flow existed carry a direct timestamp.
  if (facts.deliveredAt) return facts.deliveredAt;

  if (facts.deliveryClaimedAt) {
    const ripensAt = new Date(facts.deliveryClaimedAt);
    ripensAt.setDate(ripensAt.getDate() + autoConfirmDays);
    // Not yet ripe: the customer still has time to dispute the claim.
    return now >= ripensAt ? ripensAt : null;
  }

  return null;
}

/** Is the customer still able to dispute a seller's delivery claim? */
export function awaitingConfirmation(facts: DeliveryFacts, now: Date): boolean {
  if (facts.deliveryConfirmedAt || facts.deliveredAt) return false;
  if (!facts.deliveryClaimedAt) return false;
  return effectiveDeliveredAt(facts, now) === null;
}
