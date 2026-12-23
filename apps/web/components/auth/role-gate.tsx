"use client";

import { useAuth } from "@/lib/auth";
import { isSellerPath, isSellerPortalPath } from "@/lib/seller-routes";
import { getShoppingMode, setShoppingMode, useShoppingMode } from "@/lib/shopping-mode";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";

const SELLER_HOME = "/seller/dashboard";
// Routes any role (incl. guests) may visit without being bounced.
const NEUTRAL = ["/login", "/legal", "/logout"];

/**
 * Role-based frontend separation:
 *  - Sellers get ONLY the seller frontend (anything outside /seller → seller home).
 *  - Customers & guests can NEVER enter the seller portal (/seller/* → home/login).
 * Mounted once in the root layout; renders nothing.
 */
export function RoleGate() {
  const { user, ready } = useAuth();
  // Subscribed so the gate re-runs the moment the flag flips in this or any
  // other tab. The decision below still reads the store directly — see why.
  const shopping = useShoppingMode();
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    if (!ready) return;
    const neutral = NEUTRAL.some((p) => pathname === p || pathname.startsWith(`${p}/`));
    if (neutral) return;

    const inSeller = isSellerPath(pathname);
    // The public seller landing/pricing/login pages are open to everyone; only
    // the portal (the rest of /seller/*) is role-restricted.
    const inPortal = isSellerPortalPath(pathname);

    if (user?.role === "seller") {
      // Read the store rather than the hook value. On the hydration render the
      // hook still reports the server snapshot (false); acting on that would
      // eject a shopping seller from the storefront they just loaded.
      //
      // The flag is deliberately NOT cleared on entering the portal. A seller
      // may well have the storefront open in another tab, and clearing here
      // would broadcast through localStorage and yank that tab back to the
      // dashboard mid-browse. Ending the trip is an explicit action instead —
      // from the storefront banner or the seller top bar.
      if (getShoppingMode()) return;
      if (!inSeller) router.replace(SELLER_HOME);
    } else if (inPortal) {
      // Customers and guests cannot access the seller portal — but they CAN
      // view the public seller pages (so the "Sell" nav no longer bounces home).
      router.replace(user ? "/" : "/login?role=seller");
    }
  }, [ready, user, shopping, pathname, router]);

  // Signing out must not leave the flag behind: the next person to sign in on
  // this browser would inherit a shopping mode they never asked for.
  useEffect(() => {
    if (ready && !user && getShoppingMode()) setShoppingMode(false);
  }, [ready, user]);

  return null;
}
