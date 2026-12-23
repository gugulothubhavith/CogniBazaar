"use client";

import { ProductImage } from "@/components/product/product-image";
import { Rating } from "@/components/product/rating";
import { Button } from "@/components/ui/button";
import type { Product } from "@/lib/data/catalog";
import { useCart } from "@/lib/store/cart";
import { useWishlist } from "@/lib/store/wishlist";
import { cn, discountPct, formatINR } from "@/lib/utils";
import { Heart, Zap } from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";

export function ProductCard({ product }: { product: Product }) {
  const add = useCart((s) => s.add);
  const toggleWish = useWishlist((s) => s.toggle);
  const inWish = useWishlist((s) => s.items.some((x) => x.id === product.id));
  const d = discountPct(product.mrp, product.price);

  return (
    <div className="group relative flex flex-col overflow-hidden rounded-2xl border border-border bg-card/40 transition-all hover:-translate-y-1 hover:border-primary/40 hover:shadow-glow">
      <Link href={`/product/${product.id}`} className="relative block">
        <div className="relative aspect-square overflow-hidden bg-secondary/30">
          <ProductImage
            src={product.images[0]}
            alt={product.title}
            emoji={product.emoji}
            gradient={product.gradient}
          />
          {product.images[1] && (
            <ProductImage
              src={product.images[1]}
              alt=""
              emoji={product.emoji}
              gradient={product.gradient}
              className="opacity-0 transition-opacity duration-500 group-hover:opacity-100"
            />
          )}
        </div>
        {d > 0 && (
          <span className="absolute left-3 top-3 rounded-full bg-destructive px-2 py-0.5 text-xs font-bold text-destructive-foreground shadow-lg">
            -{d}%
          </span>
        )}
        {product.assured && (
          <span className="absolute bottom-3 left-3 rounded-full bg-background/80 px-2 py-0.5 text-[10px] font-semibold text-primary backdrop-blur">
            ✓ Assured
          </span>
        )}
      </Link>

      <button
        type="button"
        onClick={() => {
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
        }}
        aria-label="Add to wishlist"
        className="absolute right-3 top-3 grid size-8 place-items-center rounded-full bg-background/70 backdrop-blur transition hover:bg-background hover:text-primary"
      >
        <Heart className={cn("size-4", inWish && "fill-primary text-primary")} />
      </button>

      <div className="flex flex-1 flex-col p-4">
        <div className="mb-1 flex items-center gap-2">
          <span className="text-xs font-medium text-muted-foreground">{product.brand}</span>
          {product.assured && (
            <span className="rounded bg-primary/10 px-1.5 text-[10px] font-semibold text-primary">
              Assured
            </span>
          )}
        </div>

        <Link href={`/product/${product.id}`}>
          <h3 className="line-clamp-2 text-sm font-semibold leading-snug hover:text-primary">
            {product.title}
          </h3>
        </Link>

        <div className="mt-2">
          <Rating value={product.rating} count={product.ratingCount} />
        </div>

        <div className="mt-3 flex items-end gap-2">
          <span className="font-display text-lg font-bold">{formatINR(product.price)}</span>
          {d > 0 && (
            <span className="text-sm text-muted-foreground line-through">
              {formatINR(product.mrp)}
            </span>
          )}
        </div>

        {product.fastDelivery && (
          <p className="mt-1 inline-flex items-center gap-1 text-xs text-success">
            {/* The seller dispatches quickly; the courier owns the delivery date,
                so this promises pace of packing rather than an arrival time. */}
            <Zap className="size-3 fill-current" /> Priority dispatch
          </p>
        )}

        <div className="mt-auto pt-3">
          <Button
            variant="secondary"
            size="sm"
            className="w-full"
            disabled={!product.inStock}
            onClick={() => {
              add(
                {
                  id: product.id,
                  productId: product.id,
                  title: product.title,
                  price: product.price,
                  mrp: product.mrp,
                  image: product.images?.[0],
                  emoji: product.emoji,
                  gradient: product.gradient,
                  sellerId: product.sellerId,
                },
                1,
              );
              toast.success("Added to cart", { description: product.title });
            }}
          >
            {product.inStock ? "Add to cart" : "Out of stock"}
          </Button>
        </div>
      </div>
    </div>
  );
}
