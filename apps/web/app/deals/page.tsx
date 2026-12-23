import { Flame, Tag, Timer, TrendingDown } from "lucide-react";
import type { Metadata } from "next";
import { Countdown } from "@/components/deals/countdown";
import { AuroraBackground } from "@/components/landing/aurora-background";
import { Reveal } from "@/components/landing/reveal";
import { ProductCard } from "@/components/product/product-card";
import { Badge } from "@/components/ui/badge";
import { getAllProducts, type Product } from "@/lib/data/catalog";
import { fetchLiveProducts, mergeLiveCatalog } from "@/lib/data/live";
import { discountPct } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Today's Deals — up to 80% off",
  description: "Lightning deals, flash sales and the biggest discounts on CogniBazaar, refreshed daily.",
};

const grid = "grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6";

function Grid({ products }: { products: Product[] }) {
  return (
    <div className={grid}>
      {products.map((p) => (
        <ProductCard key={p.id} product={p} />
      ))}
    </div>
  );
}

// Live catalog with ISR — deals recompute as sellers change prices.
export const revalidate = 300;

export default async function DealsPage() {
  const live = await fetchLiveProducts();
  const all = live ? mergeLiveCatalog(getAllProducts(), live) : getAllProducts();
  const deals = all
    .filter((p) => p.inStock && p.mrp > p.price)
    .sort((a, b) => discountPct(b.mrp, b.price) - discountPct(a.mrp, a.price))
    .slice(0, 48);
  const lightning = deals.slice(0, 6);
  const rest = deals.slice(6);
  const topPct = deals[0] ? discountPct(deals[0].mrp, deals[0].price) : 0;

  return (
    <div>
      {/* Hero */}
      <section className="relative overflow-hidden border-b border-border">
        <AuroraBackground />
        <div className="absolute inset-0 -z-10 bg-grid mask-fade-b opacity-40" />
        <div className="container py-14 lg:py-20">
          <div className="flex flex-col items-start gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <Reveal>
                <Badge variant="glass" className="mb-4 py-1.5">
                  <Flame className="size-3.5 text-destructive" /> Mega Deal Festival · live now
                </Badge>
              </Reveal>
              <Reveal delay={0.05}>
                <h1 className="font-display text-4xl font-extrabold leading-tight tracking-tight sm:text-6xl">
                  Today's <span className="text-aurora">Deals</span>
                </h1>
              </Reveal>
              <Reveal delay={0.1}>
                <p className="mt-4 max-w-lg text-lg text-muted-foreground">
                  Up to <span className="font-bold text-foreground">{topPct}% off</span> across every
                  category — lightning deals refresh through the day. Grab them before the timer runs out.
                </p>
              </Reveal>
            </div>
            <Reveal delay={0.15}>
              <div className="rounded-3xl border border-border bg-card/60 p-6 text-center backdrop-blur">
                <p className="inline-flex items-center gap-2 text-sm font-semibold text-muted-foreground">
                  <Timer className="size-4 text-primary" /> Deals end in
                </p>
                <Countdown className="mt-3" />
              </div>
            </Reveal>
          </div>
        </div>
      </section>

      {/* Lightning deals */}
      <section className="container py-12">
        <div className="mb-6 flex items-center gap-2">
          <Flame className="size-5 text-destructive" />
          <h2 className="font-display text-2xl font-bold">Lightning deals</h2>
          <Badge variant="destructive" className="ml-1">Hot</Badge>
        </div>
        <Grid products={lightning} />
      </section>

      {/* All deals */}
      <section className="container pb-20">
        <div className="mb-6 flex items-center gap-2">
          <TrendingDown className="size-5 text-success" />
          <h2 className="font-display text-2xl font-bold">Biggest discounts</h2>
          <span className="ml-1 inline-flex items-center gap-1 text-sm text-muted-foreground">
            <Tag className="size-4" /> {rest.length} more deals
          </span>
        </div>
        <Grid products={rest} />
      </section>
    </div>
  );
}
