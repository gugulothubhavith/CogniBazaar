import { Sparkles, Store } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { AuroraBackground } from "@/components/landing/aurora-background";
import { Reveal } from "@/components/landing/reveal";
import { Badge } from "@/components/ui/badge";
import { CATEGORIES } from "@/lib/categories";
import { getAllProducts, type Product } from "@/lib/data/catalog";
import { fetchLiveProducts, mergeLiveCatalog } from "@/lib/data/live";

export const metadata: Metadata = {
  title: "Brands — shop by your favourites",
  description: "Explore every brand on CogniBazaar, from electronics to fashion, beauty and beyond.",
};

type BrandInfo = { name: string; count: number; categories: Set<string> };

function buildBrands(products: Product[]) {
  const map = new Map<string, BrandInfo>();
  for (const p of products) {
    const info = map.get(p.brand) ?? { name: p.brand, count: 0, categories: new Set<string>() };
    info.count += 1;
    info.categories.add(p.categorySlug);
    map.set(p.brand, info);
  }
  return [...map.values()].sort((a, b) => a.name.localeCompare(b.name));
}

// Live catalog with ISR — brand list follows what's actually on sale.
export const revalidate = 300;

export default async function BrandsPage() {
  const live = await fetchLiveProducts();
  const all = live ? mergeLiveCatalog(getAllProducts(), live) : getAllProducts();
  const brands = buildBrands(all);
  const byLetter = new Map<string, BrandInfo[]>();
  for (const b of brands) {
    const letter = b.name[0]?.toUpperCase() ?? "#";
    const arr = byLetter.get(letter) ?? [];
    arr.push(b);
    byLetter.set(letter, arr);
  }
  const letters = [...byLetter.keys()].sort();

  return (
    <div>
      <section className="relative overflow-hidden border-b border-border">
        <AuroraBackground />
        <div className="absolute inset-0 -z-10 bg-grid mask-fade-b opacity-40" />
        <div className="container py-14 text-center lg:py-20">
          <Reveal>
            <Badge variant="glass" className="mb-4 py-1.5">
              <Store className="size-3.5 text-primary" /> {brands.length} brands · all categories
            </Badge>
          </Reveal>
          <Reveal delay={0.05}>
            <h1 className="font-display text-4xl font-extrabold leading-tight tracking-tight sm:text-6xl">
              Shop by <span className="text-aurora">Brand</span>
            </h1>
          </Reveal>
          <Reveal delay={0.1}>
            <p className="mx-auto mt-4 max-w-xl text-lg text-muted-foreground">
              From household names to rising stars — discover every brand selling on CogniBazaar,
              each backed by transparent price history and Assured quality.
            </p>
          </Reveal>
          <Reveal delay={0.15}>
            <div className="mt-6 flex flex-wrap justify-center gap-1.5">
              {letters.map((l) => (
                <a
                  key={l}
                  href={`#letter-${l}`}
                  className="grid size-9 place-items-center rounded-lg border border-border bg-card/40 text-sm font-semibold transition hover:border-primary/50 hover:text-primary"
                >
                  {l}
                </a>
              ))}
            </div>
          </Reveal>
        </div>
      </section>

      <section className="container py-12">
        <div className="space-y-10">
          {letters.map((letter) => (
            <div key={letter} id={`letter-${letter}`} className="scroll-mt-28">
              <h2 className="mb-4 font-display text-2xl font-bold text-primary">{letter}</h2>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                {(byLetter.get(letter) ?? []).map((b) => {
                  const primary = [...b.categories][0] ?? "electronics";
                  const cat = CATEGORIES.find((c) => c.slug === primary);
                  return (
                    <Link
                      key={b.name}
                      href={`/category/${primary}?brand=${encodeURIComponent(b.name)}`}
                      className="group flex items-center gap-3 rounded-2xl border border-border bg-card/40 p-4 transition hover:border-primary/50"
                    >
                      <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-secondary/60 font-display text-lg font-bold text-primary">
                        {b.name[0]}
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate font-semibold group-hover:text-primary">
                          {b.name}
                        </span>
                        <span className="block truncate text-xs text-muted-foreground">
                          {b.count} {b.count === 1 ? "product" : "products"} · {cat?.name ?? "Marketplace"}
                        </span>
                      </span>
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        <Reveal className="mt-14">
          <div className="rounded-3xl border border-border bg-card/40 p-8 text-center">
            <Sparkles className="mx-auto size-6 text-primary" />
            <h3 className="mt-3 font-display text-xl font-bold">Are you a brand?</h3>
            <p className="mx-auto mt-2 max-w-md text-muted-foreground">
              List your products on CogniBazaar and reach shoppers across India with powerful
              analytics and transparent pricing tools.
            </p>
            <Link
              href="/seller"
              className="mt-5 inline-flex items-center gap-1.5 rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground transition hover:opacity-90"
            >
              Start selling
            </Link>
          </div>
        </Reveal>
      </section>
    </div>
  );
}
