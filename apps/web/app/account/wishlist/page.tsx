"use client";

import { ProductImage } from "@/components/product/product-image";
import { Button } from "@/components/ui/button";
import { useCart } from "@/lib/store/cart";
import { useWishlist } from "@/lib/store/wishlist";
import { cn, discountPct, formatINR } from "@/lib/utils";
import { ArrowRight, ShoppingBag, Trash2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { toast } from "sonner";

export default function WishlistPage() {
  const items = useWishlist((s) => s.items);
  const remove = useWishlist((s) => s.remove);
  const addToCart = useCart((s) => s.add);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  if (!mounted) return <div className="min-h-[40vh]" />;

  if (items.length === 0) {
    return (
      <div className="grid min-h-[40vh] place-items-center rounded-2xl border border-dashed border-border text-center">
        <div>
          <div className="mx-auto mb-3 text-5xl">💜</div>
          <h1 className="font-display text-xl font-bold">Your wishlist is empty</h1>
          <p className="mt-1 text-muted-foreground">
            Tap the heart on any product to save it here.
          </p>
          <Button asChild variant="aurora" className="mt-5">
            <Link href="/categories">
              Explore products <ArrowRight />
            </Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <h1 className="font-display text-3xl font-bold">
        Wishlist <span className="text-lg font-medium text-muted-foreground">({items.length})</span>
      </h1>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-4">
        {items.map((p) => {
          const d = discountPct(p.mrp ?? p.price, p.price);
          return (
            <div
              key={p.id}
              className="group flex flex-col overflow-hidden rounded-2xl border border-border bg-card/40"
            >
              <Link href={`/product/${p.id}`} className="relative aspect-square overflow-hidden">
                <ProductImage
                  src={p.image}
                  alt={p.title}
                  emoji={p.emoji ?? "📦"}
                  gradient={p.gradient ?? "bg-secondary"}
                  sizes="(max-width: 768px) 50vw, 25vw"
                />
              </Link>
              <div className="flex flex-1 flex-col p-4">
                <Link
                  href={`/product/${p.id}`}
                  className="line-clamp-2 text-sm font-semibold hover:text-primary"
                >
                  {p.title}
                </Link>
                <div className="mt-2 flex items-center gap-2">
                  <span className="font-display font-bold">{formatINR(p.price)}</span>
                  {d > 0 && <span className="text-xs text-success">{d}% off</span>}
                </div>
                <div className="mt-auto flex gap-2 pt-3">
                  <Button
                    size="sm"
                    className="flex-1"
                    onClick={() => {
                      addToCart(
                        {
                          id: p.id,
                          productId: p.id,
                          title: p.title,
                          price: p.price,
                          mrp: p.mrp,
                          image: p.image,
                          emoji: p.emoji,
                          gradient: p.gradient,
                        },
                        1,
                      );
                      remove(p.id);
                      toast.success("Moved to cart", { description: p.title });
                    }}
                  >
                    <ShoppingBag /> Move to cart
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label="Remove"
                    onClick={() => {
                      remove(p.id);
                      toast("Removed from wishlist");
                    }}
                  >
                    <Trash2 />
                  </Button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
