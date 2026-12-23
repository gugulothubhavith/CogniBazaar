import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getAllProducts, getProductById, getProductsByCategory } from "@/lib/data/catalog";
import {
  fetchLiveProduct,
  fetchLiveProducts,
  type LiveReview,
  mergeLiveCatalog,
  mergeLiveProduct,
} from "@/lib/data/live";
import { ProductView } from "./product-view";

// Live product data with ISR — price/stock/reviews follow the API.
export const revalidate = 300;

export function generateStaticParams() {
  return getAllProducts().map((p) => ({ id: p.id }));
}

/**
 * Metadata *and* the not-found decision.
 *
 * The 404 has to be settled here rather than in the component below. Next runs
 * `generateMetadata` first and then begins streaming the document; once the head
 * has been flushed the status line is already on the wire, so a `notFound()`
 * raised during rendering can only swap the body — the response stays HTTP 200.
 * That is exactly what happened: /product/<anything> returned 200 with the "This
 * page could not be found" page inside it, titled "Product · CogniBazaar". A
 * soft 404 like that gets indexed as a real page by search engines, and any
 * caller checking `res.ok` treats a missing product as a hit.
 *
 * Calling `fetchLiveProduct` here as well is free: it goes through `fetch`, and
 * Next memoizes identical fetches within a single render pass, so the component
 * below reuses this exact response rather than issuing a second request.
 *
 * PARTIAL: this makes the 404 page render without a stale "Product" title, but
 * verified against a production standalone build the status line for this route
 * is still 200. The same change DID produce a real 404 on /legal/[slug] and
 * /sale/[slug]. What is different here is that the metadata function awaits a
 * fetch, so the response has already begun streaming by the time notFound()
 * propagates. Removing `export const revalidate` was tried and made no
 * difference, so it is not the ISR cache. Fixing it properly likely means
 * resolving existence before the segment renders at all — a route handler or
 * middleware lookup — which is a larger change than this pass.
 */
export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const seed = getProductById(id) ?? null;
  const detail = await fetchLiveProduct(id);
  if (!detail && !seed) notFound();

  // Prefer the live title: a product that exists in the API but not in the seed
  // data used to fall through to the bare "Product".
  return {
    title: detail?.title ?? seed?.title ?? "Product",
    description: seed?.highlights[0],
  };
}

export default async function ProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const seed = getProductById(id) ?? null;
  const detail = await fetchLiveProduct(id);

  // API unreachable → seed fallback; API 404 + no seed → not found.
  if (!detail && !seed) notFound();
  const product = detail ? mergeLiveProduct(seed, detail) : (seed as NonNullable<typeof seed>);
  const reviews: LiveReview[] = detail?.reviews ?? [];

  // Related products from the live catalog (same category, best-rated first).
  const categorySeed = getProductsByCategory(product.categorySlug);
  const liveCategory = await fetchLiveProducts({ category: product.categorySlug });
  const pool = liveCategory ? mergeLiveCatalog(categorySeed, liveCategory) : categorySeed;
  const related = pool
    .filter((p) => p.id !== product.id)
    .sort((a, b) => b.rating - a.rating)
    .slice(0, 6);

  return <ProductView product={product} reviews={reviews} related={related} />;
}
