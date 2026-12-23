"use client";

import { ARViewer } from "@/components/product/ar-viewer";
import { MobileActionBar } from "@/components/product/mobile-action-bar";
import { PriceAlertButton } from "@/components/product/price-alert-button";
import { FollowButton } from "@/components/social/follow-button";
import { ComplaintDialog } from "@/components/support/complaint-dialog";
import { Button } from "@/components/ui/button";
import type { Product, ProductColor } from "@/lib/data/catalog";
import { useCart } from "@/lib/store/cart";
import { useWishlist } from "@/lib/store/wishlist";
import { cn } from "@/lib/utils";
import { Heart, Minus, Plus, ShoppingBag, Zap } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";

export function BuyBox({
  product,
  onColorChange,
}: {
  product: Product;
  /** Notified with the selected colour so the gallery can swap to its image. */
  onColorChange?: (color: ProductColor | null) => void;
}) {
  const router = useRouter();
  const add = useCart((s) => s.add);
  const toggleWish = useWishlist((s) => s.toggle);
  const inWish = useWishlist((s) => s.items.some((x) => x.id === product.id));
  const [qty, setQty] = useState(1);
  const [selected, setSelected] = useState<Record<string, string>>(() =>
    Object.fromEntries(product.variants.map((v) => [v.name, v.options[0] ?? ""])),
  );

  const colors = product.colors ?? [];
  const [colorName, setColorName] = useState(colors[0]?.name ?? "");
  // Notify the parent (gallery) of the initial + each colour selection.
  // biome-ignore lint/correctness/useExhaustiveDependencies: emit only when the colour changes
  useEffect(() => {
    onColorChange?.(colors.find((c) => c.name === colorName) ?? null);
  }, [colorName]);

  const sizes = product.sizes ?? [];
  const hasSizes = sizes.length > 0;
  // Default to the first in-stock size (or the first size if all are out).
  const [size, setSize] = useState<string>(
    () => (sizes.find((s) => s.stock > 0) ?? sizes[0])?.label ?? "",
  );
  const sizeStock = hasSizes ? (sizes.find((s) => s.label === size)?.stock ?? 0) : product.stock;
  const canBuy = product.inStock && (!hasSizes || sizeStock > 0);

  const addToCart = () => {
    if (hasSizes && !(sizeStock > 0)) {
      toast.error("Please select an available size");
      return;
    }
    const colorLabel = colors.length > 0 ? colorName : "";
    const variantKey = [hasSizes ? size : null, colorLabel || null].filter(Boolean).join("::");
    const labelSuffix = `${hasSizes ? ` (Size: ${size})` : ""}${colorLabel ? ` (${colorLabel})` : ""}`;
    add(
      {
        id: variantKey ? `${product.id}::${variantKey}` : product.id,
        productId: product.id,
        size: hasSizes ? size : undefined,
        title: `${product.title}${labelSuffix}`,
        price: product.price,
        mrp: product.mrp,
        // The photograph the shopper just chose from, not the category emoji —
        // a basket of emoji told them nothing about what was in it. The colour
        // swatch's own image wins when one is selected, so the cart line shows
        // the exact variant being bought.
        image: colors.find((c) => c.name === colorName)?.image ?? product.images?.[0],
        emoji: product.emoji,
        gradient: product.gradient,
        sellerId: product.sellerId,
      },
      qty,
    );
    toast.success("Added to cart", {
      description: `${qty} × ${product.title}${hasSizes ? ` · Size ${size}` : ""}${colorLabel ? ` · ${colorLabel}` : ""}`,
    });
  };

  const buyNow = () => {
    addToCart();
    // Straight to checkout. Stopping at the cart made "Buy now"
    // indistinguishable from "Add to cart" — it just navigated for you.
    router.push("/checkout");
  };

  const saveForLater = () => {
    toggleWish({
      id: product.id,
      title: product.title,
      price: product.price,
      mrp: product.mrp,
      image: product.images?.[0],
      emoji: product.emoji,
      gradient: product.gradient,
    });
    toast.success(inWish ? "Removed from wishlist" : "Saved to wishlist");
  };

  return (
    <div className="space-y-5">
      {colors.length > 0 && (
        <div>
          <div className="mb-2 flex items-center justify-between">
            <p className="text-sm font-semibold">Colour</p>
            <span className="text-xs text-muted-foreground">{colorName}</span>
          </div>
          <div className="flex flex-wrap gap-2.5">
            {colors.map((c) => (
              <button
                key={c.name}
                type="button"
                aria-label={c.name}
                title={c.name}
                aria-pressed={colorName === c.name}
                onClick={() => setColorName(c.name)}
                className={cn(
                  "size-9 rounded-full border-2 transition",
                  colorName === c.name
                    ? "border-primary ring-2 ring-primary/30"
                    : "border-border hover:border-primary/50",
                )}
                style={{ backgroundColor: c.hex }}
              />
            ))}
          </div>
        </div>
      )}

      {hasSizes && (
        <div>
          <div className="mb-2 flex items-center justify-between">
            <p className="text-sm font-semibold">Size</p>
            {sizeStock > 0 ? (
              <span className="text-xs text-muted-foreground">
                {sizeStock < 10 ? `Only ${sizeStock} left` : "In stock"}
              </span>
            ) : (
              <span className="text-xs font-medium text-destructive">Out of stock</span>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            {sizes.map((s) => {
              const out = s.stock <= 0;
              return (
                <button
                  key={s.label}
                  type="button"
                  disabled={out}
                  onClick={() => setSize(s.label)}
                  className={cn(
                    "rounded-lg border px-3.5 py-1.5 text-sm font-medium transition",
                    size === s.label
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-border hover:border-primary/40",
                    out &&
                      "cursor-not-allowed text-muted-foreground/50 line-through hover:border-border",
                  )}
                >
                  {s.label}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {product.variants.map((v) => (
        <div key={v.name}>
          <p className="mb-2 text-sm font-semibold">{v.name}</p>
          <div className="flex flex-wrap gap-2">
            {v.options.map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => setSelected((s) => ({ ...s, [v.name]: opt }))}
                className={cn(
                  "rounded-lg border px-3.5 py-1.5 text-sm font-medium transition",
                  selected[v.name] === opt
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-border hover:border-primary/40",
                )}
              >
                {opt}
              </button>
            ))}
          </div>
        </div>
      ))}

      <div>
        <p className="mb-2 text-sm font-semibold">Quantity</p>
        <div className="inline-flex items-center rounded-lg border border-border">
          <button
            type="button"
            className="grid size-10 place-items-center hover:bg-secondary"
            onClick={() => setQty((q) => Math.max(1, q - 1))}
            aria-label="Decrease quantity"
          >
            <Minus className="size-4" />
          </button>
          <span className="w-10 text-center font-semibold">{qty}</span>
          <button
            type="button"
            className="grid size-10 place-items-center hover:bg-secondary"
            onClick={() => setQty((q) => Math.min(10, q + 1))}
            aria-label="Increase quantity"
          >
            <Plus className="size-4" />
          </button>
        </div>
      </div>

      {/* ── Desktop actions ──
          On phones these move into a fixed bar pinned to the bottom of the
          screen (below), where a thumb can actually reach them — the pattern
          every large marketplace uses. Rendering both and hiding one keeps a
          single source of truth for the handlers. */}
      <div className="hidden gap-3 sm:flex">
        <Button
          variant="outline"
          size="lg"
          className="flex-1"
          disabled={!canBuy}
          onClick={addToCart}
        >
          <ShoppingBag /> Add to cart
        </Button>
        <Button variant="aurora" size="lg" className="flex-1" disabled={!canBuy} onClick={buyNow}>
          <Zap /> Buy now
        </Button>
        <Button variant="ghost" size="icon" aria-label="Add to wishlist" onClick={saveForLater}>
          <Heart className={cn(inWish && "fill-primary text-primary")} />
        </Button>
      </div>

      <MobileActionBar
        canBuy={canBuy}
        inWish={inWish}
        onAddToCart={addToCart}
        onBuyNow={buyNow}
        onWishlist={saveForLater}
      />

      {!product.inStock && (
        <p className="text-sm font-medium text-destructive">Currently out of stock</p>
      )}
      {product.inStock && hasSizes && sizeStock <= 0 && (
        <p className="text-sm font-medium text-destructive">
          Selected size is out of stock — pick another size
        </p>
      )}

      <ARViewer title={product.title} categorySlug={product.categorySlug} />

      <div className="flex flex-wrap items-center gap-2">
        <FollowButton kind="brand" targetId={product.brand} targetName={product.brand} />
        {/* ComplaintDialog was imported here but never rendered, so the product
            page had no way to report a faulty item at all. Scoped to the product
            so it lands in the seller's per-product queue rather than as loose
            prose someone has to match up by hand. */}
        <ComplaintDialog
          scope="product"
          productId={product.id}
          productTitle={product.title}
          sellerId={product.sellerId}
          sellerName={product.sellerName}
          defaultTarget="seller"
        />
      </div>

      <PriceAlertButton product={product} />
    </div>
  );
}
