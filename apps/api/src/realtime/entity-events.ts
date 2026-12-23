/**
 * Entity-change events — resource mapping for the change broadcast.
 *
 * The API broadcasts `entity:changed` after every successful mutation; the admin
 * turns that into React Query invalidations. Both sides need to agree on the
 * resource token, and they cannot agree by accident: the REST routes are grouped
 * by module (`/api/cms/ads`) while the admin's cache keys are grouped by screen
 * (`["ads"]`). Mapping one to the other in one tested place is the only way this
 * stays working.
 */

/** The event name carried over the socket. */
export const ENTITY_CHANGED_EVENT = "entity:changed";

export type EntityAction = "create" | "update" | "delete";

export type EntityChange = {
  /** Cache-key token, e.g. "ads" — see `resourceFromPath`. */
  resource: string;
  action: EntityAction;
  /** ISO timestamp, so a client can ignore events older than its own last write. */
  at: string;
};

/**
 * Route prefix → resource token.
 *
 * Longest prefix wins, so `/api/catalog/categories` resolves to `categories`
 * rather than being swallowed by the `/api/catalog` entry.
 */
const ROUTE_RESOURCES: ReadonlyArray<readonly [string, string]> = [
  ["cms/ads", "ads"],
  ["cms/banners", "banners"],
  ["catalog/categories", "categories"],
  ["catalog/products", "products"],
  ["support/complaints", "complaints"],
  ["rbac/staff", "staff"],
  ["rbac/roles", "rbac-roles"],
  ["settings/company", "company"],
  ["bugs", "bug-reports"],
  ["orders", "admin-orders"],
  ["sellers", "sellers"],
  ["campaigns", "campaigns"],
  ["sales", "sales"],
  ["discounts", "discounts"],
  ["coupons", "coupons"],
  ["flags", "flags"],
  ["releases", "releases"],
  ["invoices", "invoices"],
  ["moderation", "moderation"],
  ["scheduler", "scheduler"],
  ["subscriptions", "subscriptions"],
  ["notifications", "notif-templates"],
  ["settings", "settings"],
  ["catalog", "products"],
  ["cms", "cms"],
];

/**
 * Routes that must never produce an event.
 *
 * Authentication traffic is excluded on purpose: broadcasting "someone just
 * called /api/auth/login" to every connected administrator is a stream of
 * activity metadata nobody asked for, and it would fire on every token refresh.
 * Consent and telemetry writes are high-volume and nothing in the admin renders
 * them live.
 */
const IGNORED_PREFIXES = ["auth", "security/oauth", "consent", "aiops/fe-error", "health"];

/** Strip the global `/api` prefix and any leading/trailing slashes. */
function normalise(path: string): string {
  return path
    .replace(/^https?:\/\/[^/]+/, "")
    .replace(/\?.*$/, "")
    .replace(/^\/+/, "")
    // `(\/+|$)` rather than `\/+`: the bare prefix "/api" has no trailing slash
    // to match, so it survived and was reported as a resource called "api".
    .replace(/^api(\/+|$)/, "")
    .replace(/\/+$/, "");
}

/**
 * The resource token for a mutated path, or `null` when it should be ignored.
 *
 * Returns the first path segment for anything unmapped rather than `null`: a new
 * module should invalidate *something* by default, because a resource that is
 * silently dropped is exactly the bug this whole mechanism exists to fix.
 */
export function resourceFromPath(path: string): string | null {
  const clean = normalise(path);
  if (!clean) return null;

  for (const prefix of IGNORED_PREFIXES) {
    if (clean === prefix || clean.startsWith(`${prefix}/`)) return null;
  }

  for (const [prefix, resource] of ROUTE_RESOURCES) {
    if (clean === prefix || clean.startsWith(`${prefix}/`)) return resource;
  }

  return clean.split("/")[0] ?? null;
}

/** HTTP method → action, or `null` for reads. */
export function actionFromMethod(method: string): EntityAction | null {
  switch (method.toUpperCase()) {
    case "POST":
      return "create";
    case "PUT":
    case "PATCH":
      return "update";
    case "DELETE":
      return "delete";
    default:
      return null;
  }
}
