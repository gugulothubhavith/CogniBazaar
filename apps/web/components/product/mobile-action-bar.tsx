"use client";

import { cn } from "@/lib/utils";
import { Heart, ShoppingBag, Zap } from "lucide-react";

/**
 * The buy actions, pinned to the bottom of the screen on phones.
 *
 * Inline in the page they sat wherever the product copy happened to end —
 * usually well above the fold on a long listing, and cramped once two buttons
 * and a wishlist icon shared one narrow row. Every large marketplace solves
 * this the same way: a fixed bar, always reachable by a thumb, with the two
 * decisions given equal weight.
 *
 * Sizing follows the touch-target guidance both platforms publish — 48px is the
 * floor, so the buttons are 52px tall with the label at full body size rather
 * than the shrunken text a squeezed inline row forces.
 */
export function MobileActionBar({
  canBuy,
  inWish,
  onAddToCart,
  onBuyNow,
  onWishlist,
}: {
  canBuy: boolean;
  inWish: boolean;
  onAddToCart: () => void;
  onBuyNow: () => void;
  onWishlist: () => void;
}) {
  return (
    <div
      className={cn(
        "fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/95 backdrop-blur sm:hidden",
        // Clears the home indicator on iOS; 0 elsewhere.
        "pb-[env(safe-area-inset-bottom)]",
      )}
    >
      <div className="flex items-stretch gap-2 px-3 py-2.5">
        <button
          type="button"
          onClick={onWishlist}
          aria-label={inWish ? "Remove from wishlist" : "Save to wishlist"}
          className="grid w-[52px] shrink-0 place-items-center rounded-xl border border-border bg-card/60 transition active:scale-95"
        >
          <Heart className={cn("size-5", inWish && "fill-primary text-primary")} />
        </button>

        <button
          type="button"
          disabled={!canBuy}
          onClick={onAddToCart}
          className="flex h-[52px] flex-1 items-center justify-center gap-2 rounded-xl border border-primary/50 bg-primary/5 text-[15px] font-semibold text-primary transition active:scale-[0.98] disabled:opacity-50"
        >
          <ShoppingBag className="size-5" />
          Add to cart
        </button>

        <button
          type="button"
          disabled={!canBuy}
          onClick={onBuyNow}
          className="bg-aurora flex h-[52px] flex-1 items-center justify-center gap-2 rounded-xl text-[15px] font-semibold text-white transition active:scale-[0.98] disabled:opacity-50"
        >
          <Zap className="size-5" />
          Buy now
        </button>
      </div>
    </div>
  );
}
