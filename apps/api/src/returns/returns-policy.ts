/**
 * Returns and replacements — the policy, as pure functions.
 *
 * `DocumentPolicy.returnPolicy` already existed, but it is free prose printed on
 * an invoice. Prose cannot decide whether a request is in time, so nothing was
 * actually enforced. These are the machine-readable rules, kept separate from
 * the database so the awkward cases — a window that ends at midnight, an item
 * still in transit, a second request for something already being returned — can
 * be tested directly.
 *
 * Operator-editable values live in the `returns_policy` setting; the defaults
 * below are what applies before anyone changes them.
 */

export const RETURN_TYPES = ["return", "replacement"] as const;
export type ReturnType = (typeof RETURN_TYPES)[number];

export const RETURN_REASONS = [
  "damaged",
  "defective",
  "wrong_item",
  "not_as_described",
  "size_fit",
  "missing_parts",
  "changed_mind",
] as const;
export type ReturnReason = (typeof RETURN_REASONS)[number];

/**
 * Request lifecycle.
 *
 * `requested → approved → in_transit → received → refunded | replaced`, with
 * `rejected` and `cancelled` as terminal exits. Kept explicit rather than a
 * free string so a UI can render the same timeline the server believes in.
 */
export const RETURN_STATUSES = [
  "requested",
  "approved",
  "rejected",
  "in_transit",
  "received",
  "refunded",
  "replaced",
  "cancelled",
] as const;
export type ReturnStatus = (typeof RETURN_STATUSES)[number];

export type ReturnsPolicy = {
  /** Days after delivery a return may be requested. */
  returnWindowDays: number;
  /** Days after delivery a replacement may be requested. Often shorter. */
  replacementWindowDays: number;
  /**
   * Category slugs that cannot be returned once delivered — hygiene, perishables
   * and made-to-order goods. Stated as data because it is a commercial decision,
   * not a technical one.
   */
  nonReturnableCategories: string[];
  /**
   * Reasons that are the seller's fault and therefore always accepted, even
   * outside the window. A damaged item is not a change of mind, and refusing it
   * on a technicality is how a marketplace loses a customer permanently.
   */
  alwaysAcceptedReasons: ReturnReason[];
};

export const DEFAULT_RETURNS_POLICY: ReturnsPolicy = {
  returnWindowDays: 7,
  replacementWindowDays: 7,
  nonReturnableCategories: ["grocery", "health"],
  alwaysAcceptedReasons: ["damaged", "defective", "wrong_item", "missing_parts"],
};

/** Coerce a stored setting into a usable policy, filling anything absent. */
export function normaliseReturnsPolicy(raw: unknown): ReturnsPolicy {
  const value = (raw ?? {}) as Partial<ReturnsPolicy>;
  const positiveInt = (n: unknown, fallback: number) =>
    typeof n === "number" && Number.isFinite(n) && n >= 0 ? Math.floor(n) : fallback;

  return {
    returnWindowDays: positiveInt(value.returnWindowDays, DEFAULT_RETURNS_POLICY.returnWindowDays),
    replacementWindowDays: positiveInt(
      value.replacementWindowDays,
      DEFAULT_RETURNS_POLICY.replacementWindowDays,
    ),
    nonReturnableCategories: Array.isArray(value.nonReturnableCategories)
      ? value.nonReturnableCategories.filter((c): c is string => typeof c === "string")
      : DEFAULT_RETURNS_POLICY.nonReturnableCategories,
    alwaysAcceptedReasons: Array.isArray(value.alwaysAcceptedReasons)
      ? value.alwaysAcceptedReasons.filter((r): r is ReturnReason =>
          (RETURN_REASONS as readonly string[]).includes(r as string),
        )
      : DEFAULT_RETURNS_POLICY.alwaysAcceptedReasons,
  };
}

/** When the window closes for an item delivered at `deliveredAt`. */
export function windowEndsAt(
  deliveredAt: Date,
  type: ReturnType,
  policy: ReturnsPolicy,
): Date {
  const days =
    type === "replacement" ? policy.replacementWindowDays : policy.returnWindowDays;
  const end = new Date(deliveredAt);
  // End of the *day* the window expires, not the same clock time. A parcel
  // delivered at 17:00 on day one otherwise gives a shorter final day than one
  // delivered at 09:00, which reads as arbitrary to the person it happens to.
  end.setDate(end.getDate() + days);
  end.setHours(23, 59, 59, 999);
  return end;
}

export type EligibilityInput = {
  type: ReturnType;
  reason?: ReturnReason;
  orderStatus: string;
  deliveredAt: Date | null;
  categorySlug?: string;
  /** An open request already covering this item. */
  existingStatus?: ReturnStatus | null;
  now: Date;
  policy: ReturnsPolicy;
};

export type Eligibility =
  | { eligible: true; windowEndsAt: Date }
  | { eligible: false; reason: string };

/**
 * May this item be returned or replaced right now?
 *
 * Order matters: the messages are what a customer reads, so the most specific
 * and most actionable explanation has to win. "You already have a return open
 * for this" is useful; "this category is non-returnable" in the same situation
 * is not.
 */
export function checkEligibility(input: EligibilityInput): Eligibility {
  const { policy } = input;

  if (input.existingStatus && !isClosed(input.existingStatus)) {
    return { eligible: false, reason: "A request for this item is already open." };
  }

  if (input.orderStatus === "cancelled") {
    return { eligible: false, reason: "This order was cancelled, so there is nothing to return." };
  }

  if (input.orderStatus !== "delivered" || !input.deliveredAt) {
    return {
      eligible: false,
      reason: "This item has not been delivered yet. Returns open once it arrives.",
    };
  }

  // Seller-fault reasons bypass both the window and the category list: refusing
  // a damaged item on a technicality costs far more than the item.
  const alwaysAccepted = input.reason ? policy.alwaysAcceptedReasons.includes(input.reason) : false;

  if (
    !alwaysAccepted &&
    input.categorySlug &&
    policy.nonReturnableCategories.includes(input.categorySlug)
  ) {
    return {
      eligible: false,
      reason: "Items in this category cannot be returned once delivered.",
    };
  }

  const ends = windowEndsAt(input.deliveredAt, input.type, policy);
  if (!alwaysAccepted && input.now > ends) {
    const label = input.type === "replacement" ? "replacement" : "return";
    return { eligible: false, reason: `The ${label} window for this item has closed.` };
  }

  return { eligible: true, windowEndsAt: ends };
}

/** Terminal states — a new request is allowed once a previous one reached one. */
export function isClosed(status: ReturnStatus): boolean {
  return (
    status === "rejected" ||
    status === "cancelled" ||
    status === "refunded" ||
    status === "replaced"
  );
}

/**
 * Permitted status moves.
 *
 * A table rather than scattered `if`s, so an impossible jump — "refunded"
 * straight back to "requested", or a rejected request quietly becoming approved
 * — cannot be made by whoever writes the next endpoint.
 */
const TRANSITIONS: Readonly<Record<ReturnStatus, readonly ReturnStatus[]>> = {
  requested: ["approved", "rejected", "cancelled"],
  approved: ["in_transit", "cancelled"],
  in_transit: ["received", "cancelled"],
  received: ["refunded", "replaced"],
  rejected: [],
  refunded: [],
  replaced: [],
  cancelled: [],
};

export function canTransition(from: ReturnStatus, to: ReturnStatus): boolean {
  return TRANSITIONS[from]?.includes(to) ?? false;
}

/** Who is allowed to make a given move. */
export function canActorTransition(
  actor: "customer" | "seller" | "admin",
  to: ReturnStatus,
): boolean {
  if (actor === "admin") return true;
  // A customer may withdraw their own request and nothing else — deciding it is
  // not theirs to do.
  if (actor === "customer") return to === "cancelled";
  // Sellers handle their own returns but cannot mark money as refunded; that is
  // the platform's ledger.
  return to !== "refunded";
}

/** Human label for a status, shared by every surface that renders the timeline. */
export function returnStatusLabel(status: string): string {
  switch (status) {
    case "requested":
      return "Requested";
    case "approved":
      return "Approved";
    case "rejected":
      return "Rejected";
    case "in_transit":
      return "On its way back";
    case "received":
      return "Received";
    case "refunded":
      return "Refunded";
    case "replaced":
      return "Replaced";
    case "cancelled":
      return "Cancelled";
    default:
      return status;
  }
}
