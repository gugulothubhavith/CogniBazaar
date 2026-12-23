"use client";

import { Store } from "lucide-react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { setShoppingMode, useShoppingMode } from "@/lib/shopping-mode";

/** Slim bar shown on the storefront when a SELLER is browsing as a customer
 *  with their own account, offering a one-click return to the Seller Hub. */
export function ShopperModeBanner() {
  const { user } = useAuth();
  const shopping = useShoppingMode();
  const router = useRouter();

  if (user?.role !== "seller" || !shopping) return null;

  return (
    <div className="bg-aurora text-white">
      <div className="container flex h-9 items-center justify-center gap-3 text-xs font-medium sm:text-sm">
        <span>You're shopping as a customer with your seller account.</span>
        <button
          type="button"
          onClick={() => {
            setShoppingMode(false);
            router.push("/seller/dashboard");
          }}
          className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-3 py-1 font-semibold backdrop-blur transition hover:bg-white/30"
        >
          <Store className="size-3.5" /> Return to Seller Hub
        </button>
      </div>
    </div>
  );
}
