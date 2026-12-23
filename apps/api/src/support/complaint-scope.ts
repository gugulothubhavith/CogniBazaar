import { COMPLAINT_SCOPES } from "./dto";

/**
 * What a complaint attaches to, and who therefore handles it.
 *
 * Three dimensions are easy to conflate and are deliberately separate:
 *
 *   - `category` — the kind of problem (delivery, payment, refund…)
 *   - `scope`    — the entity it is about (an order, a product, a seller, us)
 *   - `target`   — who has to answer it (the seller, or the platform)
 *
 * The rules below are the ones that must not be got wrong: a complaint about the
 * platform cannot be handed to a merchant to answer, and a complaint about a
 * product has to reach whoever sells it. They are pure so they can be tested
 * without a database.
 */

export type ComplaintScope = (typeof COMPLAINT_SCOPES)[number];
export type ComplaintTarget = "admin" | "seller";

export function isScope(value: unknown): value is ComplaintScope {
  return COMPLAINT_SCOPES.includes(value as ComplaintScope);
}

/**
 * Work out the scope from what the caller supplied.
 *
 * An omitted scope is inferred from the attachments rather than defaulting to
 * "general": clients written before scopes existed send only an `orderId`, and
 * filing those as unscoped would make the new filters lie about the backlog.
 */
export function resolveScope(input: {
  requested?: string;
  productId?: string;
  orderId?: string;
}): ComplaintScope {
  if (isScope(input.requested)) return input.requested;
  if (input.productId) return "product";
  if (input.orderId) return "order";
  return "general";
}

/**
 * Final routing for a complaint, after the scope is known.
 *
 * Returns the corrected triple rather than mutating, so the caller cannot apply
 * half of it.
 */
export function routeComplaint(input: {
  scope: ComplaintScope;
  target: ComplaintTarget;
  sellerId?: string;
}): { scope: ComplaintScope; target: ComplaintTarget; sellerId?: string } {
  // A complaint about the platform is ours to answer by definition. Honouring a
  // `target=seller` here would put "your checkout is broken" into a merchant's
  // queue, where they can neither fix it nor close it.
  if (input.scope === "platform") {
    return { scope: "platform", target: "admin", sellerId: undefined };
  }

  // "About a seller" with no seller attached is not about a seller. Left as-is
  // it would sit in a scope filter that no seller queue ever matches, so it would
  // silently never be actioned.
  if (input.scope === "seller" && !input.sellerId) {
    return { scope: "general", target: input.target, sellerId: undefined };
  }

  return {
    scope: input.scope,
    target: input.target,
    // A seller id on an admin-targeted complaint is retained: it records which
    // merchant the complaint concerns even though the platform is answering.
    sellerId: input.sellerId,
  };
}

/** Human label for a scope, shared by the admin and seller queues. */
export function scopeLabel(scope: string): string {
  switch (scope) {
    case "order":
      return "Order";
    case "product":
      return "Product";
    case "seller":
      return "Seller";
    case "platform":
      return "Platform";
    default:
      return "General";
  }
}
