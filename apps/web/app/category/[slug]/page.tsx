import { SearchX } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AdRail } from "@/components/cms/ad-rail";
import { FilterSheet } from "@/components/product/filter-sheet";
import { Filters } from "@/components/product/filters";
import { ProductCard } from "@/components/product/product-card";
import { SortBar } from "@/components/product/sort-bar";
import { CATEGORIES } from "@/lib/categories";
import { getProductsByCategory } from "@/lib/data/catalog";
import {
  buildFacets,
  filterProducts,
  parseCatalogParams,
  sortProducts,
} from "@/lib/data/catalog-query";
import { fetchLiveProducts, mergeLiveCatalog } from "@/lib/data/live";

type SP = Record<string, string | string[] | undefined>;

export function generateStaticParams() {
  return CATEGORIES.map((c) => ({ slug: c.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const cat = CATEGORIES.find((c) => c.slug === slug);
  // Settle the 404 before the document starts streaming — see the note in
  // app/product/[id]/page.tsx. Raising it in the component below only swaps the
  // body; the status line has already gone out as 200.
  //
  // PARTIAL, as on the product route: this drops the misleading title, but a
  // production build still answers 200 for an unknown slug. This page reads
  // `searchParams` (filters/sort), which forces dynamic rendering and therefore
  // streaming, so the status is committed before notFound() lands.
  if (!cat) notFound();
  return { title: cat.name };
}

export default async function CategoryPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<SP>;
}) {
  const { slug } = await params;
  const sp = await searchParams;
  const cat = CATEGORIES.find((c) => c.slug === slug);
  if (!cat) notFound();

  const catParams = parseCatalogParams(sp);
  const sort = (typeof sp.sort === "string" ? sp.sort : undefined) ?? "relevance";

  // Live catalog from the API (ISR-cached); static seed only as fallback when
  // the API is unreachable (e.g. build without the API running).
  const live = await fetchLiveProducts({ category: slug });
  const base = live ? mergeLiveCatalog(getProductsByCategory(slug), live) : getProductsByCategory(slug);
  const products = sortProducts(filterProducts(base, catParams), sort);

  // Counts are derived from the same list the grid renders, so an option that
  // leads nowhere shows a zero instead of being discovered by clicking it.
  const facets = buildFacets(base, catParams);
  const basePath = `/category/${slug}`;

  const empty = (
    <div className="grid place-items-center rounded-2xl border border-dashed border-border py-24 text-center">
      <SearchX className="mb-3 size-10 text-muted-foreground" />
      <p className="font-semibold">No products match your filters</p>
      <Link href={basePath} className="mt-2 text-sm text-primary hover:underline">
        Clear filters
      </Link>
    </div>
  );

  return (
    <div className="container py-8">
      <nav className="mb-4 flex items-center gap-1.5 text-sm text-muted-foreground">
        <Link href="/" className="hover:text-foreground">
          Home
        </Link>
        <span>/</span>
        <Link href="/categories" className="hover:text-foreground">
          Categories
        </Link>
        <span>/</span>
        <span className="text-foreground">{cat.name}</span>
      </nav>

      <div className="mb-6 flex items-center gap-4">
        <span className={`grid size-14 place-items-center overflow-hidden rounded-2xl text-3xl ${cat.gradient}`}>
          {cat.imageUrl ? (
            // biome-ignore lint/a11y/useAltText: decorative category thumbnail
            <img src={cat.imageUrl} alt="" className="size-full object-cover" />
          ) : (
            cat.emoji
          )}
        </span>
        <div>
          <h1 className="font-display text-3xl font-bold">{cat.name}</h1>
          <p className="text-sm text-muted-foreground">{cat.subcategories.join(" · ")}</p>
        </div>
      </div>

      {/* Admin-managed ads for the category placement (live /cms/ads).
          Negative inset cancels this page's own `container`, since AdRail
          brings its own. */}
      <div className="-mx-4 sm:-mx-6 lg:-mx-8">
        <AdRail placement="category" />
      </div>

      <div className="grid gap-8 lg:grid-cols-[260px_1fr]">
        <div className="hidden lg:block">
          <Filters facets={facets} basePath={basePath} />
        </div>

        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <FilterSheet facets={facets} basePath={basePath} />
            <div className="min-w-0 flex-1">
              <SortBar basePath={basePath} total={products.length} />
            </div>
          </div>
          {products.length === 0 ? (
            empty
          ) : (
            <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">
              {products.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
