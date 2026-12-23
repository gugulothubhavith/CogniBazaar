/**
 * Single source of truth for which `/seller/*` paths are the role-gated seller
 * **portal** vs. the **public** seller marketing/auth pages.
 *
 * The public pages (`/seller` landing, pricing, grow, login) are open to every
 * visitor and use the normal storefront chrome (header/footer). The portal
 * (dashboard, orders, products, …) lives in the `(portal)` route group, is
 * restricted to signed-in sellers, and ships its own seller top bar.
 *
 * Both {@link RoleGate} and {@link SiteChrome} import from here so the gating
 * and the chrome can never disagree about a given route.
 */

/**
 * The seller landing page, which is public but is *not* a prefix.
 *
 * This was previously listed alongside the others and matched with
 * `pathname.startsWith(`${p}/`)`. With `p = "/seller"` that test is true for
 * every single portal route, so `isSellerPublicPath` returned true for all of
 * them and `isSellerPortalPath` therefore returned false for all of them. Two
 * things followed: the storefront header and footer rendered on top of the
 * seller portal's own chrome, and RoleGate stopped bouncing customers and
 * guests out of the portal entirely. Matching it exactly is the fix.
 */
const SELLER_PUBLIC_EXACT = ["/seller"];

/** Public seller sections that legitimately own their sub-paths. */
const SELLER_PUBLIC_PREFIXES = ["/seller/login", "/seller/pricing", "/seller/grow"];

/** True for any path under the seller area (public landing or portal). */
export function isSellerPath(pathname: string): boolean {
  return pathname === "/seller" || pathname.startsWith("/seller/");
}

/** True for the public seller marketing/auth pages (never role-gated). */
export function isSellerPublicPath(pathname: string): boolean {
  if (SELLER_PUBLIC_EXACT.includes(pathname)) return true;
  return SELLER_PUBLIC_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

/** True only for the role-gated, chrome-owning seller portal routes. */
export function isSellerPortalPath(pathname: string): boolean {
  return isSellerPath(pathname) && !isSellerPublicPath(pathname);
}
