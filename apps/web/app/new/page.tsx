import { Clock, Sparkles, TrendingUp } from "lucide-react";
import type { Metadata } from "next";
import { AuroraBackground } from "@/components/landing/aurora-background";
import { Reveal } from "@/components/landing/reveal";
import { ProductCard } from "@/components/product/product-card";
import { Badge } from "@/components/ui/badge";
import { CATEGORIES } from "@/lib/categories";
import { getAllProducts, type Product } from "@/lib/data/catalog";
import { fetchLiveProducts, mergeLiveCatalog } from "@/lib/data/live";

export const metadata: Metadata = {
  title: "New Arrivals — just landed",
  description: "The latest products across every category on CogniBazaar, fresh off the shelf.",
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

// Live catalog with ISR — new seller listings appear without a redeploy.
export const revalidate = 300;

export default async function NewArrivalsPage() {
  const live = await fetchLiveProducts();
  const all = live ? mergeLiveCatalog(getAllProducts(), live) : getAllProducts();
  const arrivals = [...all]
    .sort((a, b) => +new Date(b.registeredAt) - +new Date(a.registeredAt))
    .slice(0, 36);
  const trending = [...all].sort((a, b) => b.ratingCount - a.ratingCount).slice(0, 6);
  const hero = arrivals.slice(0, 6);
  const rest = arrivals.slice(6);

  return (
    <div>
      {/* Hero */}
      <section className="relative overflow-hidden border-b border-border">
        <AuroraBackground />
        <div className="absolute inset-0 -z-10 bg-grid mask-fade-b opacity-40" />
        <div className="container py-14 text-center lg:py-20">
          <Reveal>
            <Badge variant="glass" className="mb-4 py-1.5">
              <Sparkles className="size-3.5 text-primary" /> Fresh drops · updated daily
            </Badge>
          </Reveal>
          <Reveal delay={0.05}>
            <h1 className="font-display text-4xl font-extrabold leading-tight tracking-tight sm:text-6xl">
              New <span className="text-aurora">Arrivals</span>
            </h1>
          </Reveal>
          <Reveal delay={0.1}>
            <p className="mx-auto mt-4 max-w-xl text-lg text-muted-foreground">
              The latest and greatest, just landed across all {CATEGORIES.length} categories — be the
              first to discover what's new.
            </p>
          </Reveal>
          <Reveal delay={0.15}>
            <div className="mt-6 flex flex-wrap justify-center gap-2">
              {CATEGORIES.slice(0, 8).map((c) => (
                <a
                  key={c.slug}
                  href={`/category/${c.slug}`}
                  className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card/40 px-3 py-1.5 text-sm font-medium transition hover:border-primary/50 hover:text-primary"
                >
                  <span>{c.emoji}</span> {c.name}
                </a>
              ))}
            </div>
          </Reveal>
        </div>
      </section>

      {/* Just landed */}
      <section className="container py-12">
        <div className="mb-6 flex items-center gap-2">
          <Clock className="size-5 text-primary" />
          <h2 className="font-display text-2xl font-bold">Just landed</h2>
        </div>
        <Grid products={hero} />
      </section>

      {/* Trending */}
      <section className="container pb-4">
        <div className="mb-6 flex items-center gap-2">
          <TrendingUp className="size-5 text-success" />
          <h2 className="font-display text-2xl font-bold">Trending this week</h2>
        </div>
        <Grid products={trending} />
      </section>

      {/* More new */}
      <section className="container py-12">
        <h2 className="mb-6 font-display text-2xl font-bold">More fresh finds</h2>
        <Grid products={rest} />
      </section>
    </div>
  );
}
