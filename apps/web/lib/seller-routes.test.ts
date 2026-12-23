import { describe, expect, it } from "vitest";
import { isSellerPath, isSellerPortalPath, isSellerPublicPath } from "./seller-routes";

/**
 * These classifications decide two separate things — which chrome renders, and
 * whether RoleGate bounces a non-seller out — so a mistake here is not cosmetic.
 *
 * The original bug: "/seller" sat in the public list and was matched with a
 * `startsWith(p + "/")` prefix test, which is true for every route under
 * /seller/. Every portal route was therefore classified public, the storefront
 * header and footer rendered on top of the portal's own top bar, and customers
 * and guests were never redirected away from the seller portal at all.
 */
describe("seller route classification", () => {
  const PORTAL = [
    "/seller/dashboard",
    "/seller/orders",
    "/seller/products",
    "/seller/payouts",
    "/seller/settings",
    "/seller/analytics",
    "/seller/complaints",
    "/seller/returns",
    "/seller/messages",
    "/seller/subscriptions",
  ];

  const PUBLIC = ["/seller", "/seller/login", "/seller/pricing", "/seller/grow"];

  it.each(PORTAL)("treats %s as the role-gated portal", (path) => {
    expect(isSellerPortalPath(path)).toBe(true);
    expect(isSellerPublicPath(path)).toBe(false);
  });

  it.each(PUBLIC)("treats %s as a public seller page", (path) => {
    expect(isSellerPublicPath(path)).toBe(true);
    expect(isSellerPortalPath(path)).toBe(false);
  });

  it("keeps sub-paths of a public section public", () => {
    expect(isSellerPublicPath("/seller/pricing/enterprise")).toBe(true);
    expect(isSellerPortalPath("/seller/pricing/enterprise")).toBe(false);
  });

  it("does not classify a portal sub-path as public", () => {
    expect(isSellerPortalPath("/seller/orders/CB-1024")).toBe(true);
  });

  it("recognises the whole seller area, public or not", () => {
    for (const path of [...PORTAL, ...PUBLIC]) expect(isSellerPath(path)).toBe(true);
  });

  it("leaves non-seller routes alone", () => {
    for (const path of ["/", "/cart", "/account", "/sellers", "/selling"]) {
      expect(isSellerPath(path)).toBe(false);
      expect(isSellerPortalPath(path)).toBe(false);
    }
  });
});
