"use client";

import { CheckCircle2, MessageCircleQuestion, RefreshCcw, ShieldCheck, Store, Truck } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { NumberTicker } from "@/components/landing/number-ticker";
import { BuyBox } from "@/components/product/buy-box";
import { PriceHistoryChart } from "@/components/product/price-history-chart";
import { ProductCard } from "@/components/product/product-card";
import { ProductGallery } from "@/components/product/product-gallery";
import { ProductImage } from "@/components/product/product-image";
import { Rating, StarRow } from "@/components/product/rating";
import { ShareButton } from "@/components/product/share-button";
import { Badge } from "@/components/ui/badge";
import { CATEGORIES } from "@/lib/categories";
import { type Product, type ProductColor, priceStats } from "@/lib/data/catalog";
import type { LiveReview } from "@/lib/data/live";
import { discountPct, formatINR } from "@/lib/utils";

/**
 * Client PDP body. The server page resolves the live product (API merged over
 * the static seed), real approved reviews, and related products — this
 * component only renders them plus the interactive buy box.
 */
export function ProductView({
  product,
  reviews,
  related,
}: {
  product: Product;
  reviews: LiveReview[];
  related: Product[];
}) {
  const [activeColor, setActiveColor] = useState<ProductColor | null>(null);

  const stats = priceStats(product.priceHistory);
  const d = discountPct(product.mrp, product.price);
  const cat = CATEGORIES.find((c) => c.slug === product.categorySlug);
  const ratingDist = [5, 4, 3, 2, 1].map((star) => ({
    star,
    pct: product.ratingCount > 0
      ? Math.max(2, Math.round((star === Math.round(product.rating) ? 55 : 12) - Math.abs(star - product.rating) * 6))
      : 0,
  }));

  return (
    // The extra bottom padding on phones clears the fixed buy bar, so the last
    // section of the page is never trapped underneath it.
    <div className="container py-6 pb-28 sm:pb-6">
      <nav className="mb-5 flex flex-wrap items-center gap-1.5 text-sm text-muted-foreground">
        <Link href="/" className="hover:text-foreground">Home</Link>
        <span>/</span>
        <Link href={`/category/${product.categorySlug}`} className="hover:text-foreground">
          {cat?.name}
        </Link>
        <span>/</span>
        <span className="line-clamp-1 text-foreground">{product.title}</span>
      </nav>

      <div className="grid gap-10 lg:grid-cols-2">
        {/* Gallery */}
        <div className="lg:sticky lg:top-28 lg:self-start">
          <ProductGallery
            images={product.images}
            emoji={product.emoji}
            gradient={product.gradient}
            title={product.title}
            overrideSrc={activeColor?.image}
          />
          <div className="mt-5 grid grid-cols-3 gap-3 text-center text-xs">
            <TrustItem icon={<Truck className="size-5" />} label="Free delivery" />
            <TrustItem icon={<RefreshCcw className="size-5" />} label="7-day returns" />
            <TrustItem icon={<ShieldCheck className="size-5" />} label="Assured quality" />
          </div>
        </div>

        {/* Summary + buy */}
        <div>
          <div className="mb-2 flex items-center gap-2">
            <span className="text-sm font-medium text-muted-foreground">{product.brand}</span>
            {product.assured && <Badge>CogniBazaar Assured</Badge>}
          </div>
          {/* Share sits beside the title rather than in the mobile action bar:
              that bar is for the buying decision, and a fourth button there
              squeezed "Add to cart" to about 108px at 360px wide. Next to the
              title it is discoverable at every breakpoint. */}
          <div className="flex items-start justify-between gap-3">
            <h1 className="font-display text-2xl font-bold sm:text-3xl">{product.title}</h1>
            <div className="shrink-0">
              <ShareButton
                title={product.title}
                price={formatINR(product.price)}
                variant="outline"
              />
            </div>
          </div>

          <div className="mt-3 flex items-center gap-3">
            <Rating value={product.rating} count={product.ratingCount} />
            <span className="text-sm text-muted-foreground">·</span>
            <span className="text-sm text-muted-foreground">{product.subcategory}</span>
          </div>

          <div className="mt-5 flex flex-wrap items-end gap-3">
            <NumberTicker
              value={product.price}
              prefix="₹"
              duration={1.1}
              className="font-display text-4xl font-extrabold"
            />
            {d > 0 && (
              <>
                <span className="text-lg text-muted-foreground line-through">{formatINR(product.mrp)}</span>
                <Badge variant="success" className="mb-1">{d}% off</Badge>
              </>
            )}
          </div>
          {stats.isLowest && (
            <p className="mt-1.5 inline-flex items-center gap-1.5 text-sm font-medium text-success">
              <CheckCircle2 className="size-4" /> Lowest price since launch
            </p>
          )}
          <p className="mt-1 text-xs text-muted-foreground">Inclusive of all taxes</p>

          <div className="my-6 h-px bg-border" />

          <BuyBox product={product} onColorChange={setActiveColor} />

          <div className="mt-6 flex items-center gap-3 rounded-xl border border-border bg-card/40 p-4">
            <Store className="size-5 text-primary" />
            <div className="text-sm">
              <p className="text-muted-foreground">Sold by</p>
              <Link href={`/seller`} className="font-semibold hover:text-primary">
                {product.sellerName}
              </Link>
            </div>
            {product.ratingCount > 0 && (
              <Rating value={Math.min(5, product.rating + 0.1)} className="ml-auto" />
            )}
          </div>

          <ul className="mt-6 space-y-2">
            {product.highlights.map((h) => (
              <li key={h} className="flex items-start gap-2 text-sm">
                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-primary" />
                {h}
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Description */}
      <div className="mt-14 grid gap-10 lg:grid-cols-[1.4fr_1fr]">
        <div>
          <h2 className="font-display text-2xl font-bold">Product description</h2>
          <p className="mt-4 leading-relaxed text-muted-foreground">{product.description}</p>

          {product.highlights.length > 0 && (
            <ul className="mt-6 grid gap-2 sm:grid-cols-2">
              {product.highlights.map((h) => (
                <li key={h} className="flex items-start gap-2 rounded-xl border border-border bg-card/40 p-3 text-sm">
                  <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-primary" />
                  {h}
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-2xl border border-border bg-card/40 p-5">
          <h3 className="font-display text-lg font-bold">At a glance</h3>
          <dl className="mt-4 divide-y divide-border text-sm">
            {[
              ["Brand", product.brand],
              ["Category", cat?.name ?? "—"],
              ["Subcategory", product.subcategory],
              ["Seller", product.sellerName],
              ["MRP", formatINR(product.mrp)],
              ["Avg. price (tracked)", formatINR(stats.avg)],
              ["Availability", product.inStock ? `In stock (${product.stock})` : "Out of stock"],
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between gap-4 py-2.5">
                <dt className="text-muted-foreground">{k}</dt>
                <dd className="text-right font-medium">{v}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>

      {/* Showcase */}
      {product.showcase.length > 0 && (
        <div className="mt-14">
          <h2 className="font-display text-2xl font-bold">Why you'll love it</h2>
          <div className="mt-6 grid gap-5 md:grid-cols-3">
            {product.showcase.map((block) => (
              <div
                key={block.title}
                className="group overflow-hidden rounded-2xl border border-border bg-card/40"
              >
                <div className="relative aspect-[4/3] overflow-hidden bg-secondary/30">
                  <ProductImage
                    src={block.image}
                    alt={block.title}
                    emoji={product.emoji}
                    gradient={product.gradient}
                    emojiClass="text-5xl"
                    sizes="(max-width: 768px) 100vw, 33vw"
                  />
                </div>
                <div className="p-5">
                  <h3 className="font-semibold">{block.title}</h3>
                  <p className="mt-1.5 text-sm text-muted-foreground">{block.text}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Price history + full specifications */}
      <div className="mt-14 grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <PriceHistoryChart
          history={product.priceHistory}
          registeredAt={product.registeredAt}
          mrp={product.mrp}
          price={product.price}
        />

        <div className="rounded-2xl border border-border bg-card/40 p-5">
          <h3 className="font-display text-lg font-bold">Specifications</h3>
          <div className="mt-4 space-y-5">
            {product.specifications.map((sg) => (
              <div key={sg.group}>
                <p className="text-xs font-semibold uppercase tracking-wide text-primary">{sg.group}</p>
                <dl className="mt-2 divide-y divide-border text-sm">
                  {sg.items.map((it) => (
                    <div key={it.label} className="flex justify-between gap-4 py-2">
                      <dt className="text-muted-foreground">{it.label}</dt>
                      <dd className="text-right font-medium">{it.value}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Reviews */}
      <div className="mt-14">
        <h2 className="font-display text-2xl font-bold">Ratings & reviews</h2>
        <div className="mt-6 grid gap-8 lg:grid-cols-[280px_1fr]">
          <div className="rounded-2xl border border-border bg-card/40 p-5 text-center">
            {product.ratingCount > 0 ? (
              <>
                <p className="font-display text-5xl font-extrabold">{product.rating.toFixed(1)}</p>
                <div className="mt-2 flex justify-center">
                  <StarRow value={product.rating} />
                </div>
                <p className="mt-1 text-sm text-muted-foreground">
                  {product.ratingCount.toLocaleString("en-IN")} ratings
                </p>
                <div className="mt-5 space-y-1.5">
                  {ratingDist.map((r) => (
                    <div key={r.star} className="flex items-center gap-2 text-xs">
                      <span className="w-3">{r.star}</span>
                      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-secondary">
                        <div className="h-full rounded-full bg-warning" style={{ width: `${r.pct}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <p className="text-sm text-muted-foreground py-8">No ratings yet</p>
            )}
          </div>

          <div className="space-y-4">
            {reviews.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border p-5 text-sm text-muted-foreground">
                No reviews yet — be the first to share your experience.
              </div>
            ) : (
              reviews.map((r) => (
                <div key={r.id} className="rounded-2xl border border-border bg-card/40 p-5">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded-md bg-success px-1.5 py-0.5 text-xs font-bold text-success-foreground">
                      {r.rating}★
                    </span>
                    <span className="font-semibold">{r.title}</span>
                  </div>
                  <p className="mt-2 text-sm text-muted-foreground">{r.body}</p>
                  <div className="mt-3 flex items-center gap-3 text-xs text-muted-foreground">
                    <span>{r.author}</span>
                    <span>·</span>
                    <span>
                      {new Date(r.date).toLocaleDateString("en-IN", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      })}
                    </span>
                  </div>
                </div>
              ))
            )}

            <div className="flex items-center gap-3 rounded-2xl border border-dashed border-border p-5 text-sm">
              <MessageCircleQuestion className="size-5 text-primary" />
              <span className="text-muted-foreground">Have a question about this product?</span>
              <Link href="/help/faqs" className="ml-auto font-semibold text-primary hover:underline">
                Ask in Q&amp;A
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* Related */}
      {related.length > 0 && (
        <div className="mt-14">
          <h2 className="mb-6 font-display text-2xl font-bold">You might also like</h2>
          <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
            {related.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function TrustItem({ icon, label }: { icon: React.ReactNode; label: string }) {
  return (
    <div className="flex flex-col items-center gap-1.5 rounded-xl border border-border bg-card/40 py-3 text-muted-foreground">
      <span className="text-primary">{icon}</span>
      {label}
    </div>
  );
}
