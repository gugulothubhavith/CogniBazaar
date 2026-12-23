// Server-side catalog reads for server components (ISR). Every helper returns
// null on failure so pages can fall back to the static seed at build time.
// Uses the *internal* base URL: these fetches run in the Node process, which
// under Docker cannot reach the browser-facing address (see lib/api-base.ts).
import { serverApiBase } from "@/lib/api-base";
import { CATEGORIES } from "@/lib/categories";
import { decodeVariants } from "@/lib/data/api-extras";
import type { PricePoint, Product, SpecGroup } from "@/lib/data/catalog";
import { imagesFor } from "@/lib/data/images";

const REVALIDATE_SECONDS = 300;

/** Whole calendar months between two dates. */
function monthsBetween(from: Date, to: Date): number {
  return (to.getFullYear() - from.getFullYear()) * 12 + (to.getMonth() - from.getMonth());
}

/**
 * Deterministic price-history synthesis for products whose DB record carries
 * fewer than two price points.
 *
 * It only ever produces one point per **elapsed calendar month** since the
 * product was listed. An earlier version forced a minimum of six points and
 * spread them across the time since listing, so a product listed today got six
 * readings a few hours apart — every axis label rendered the same month, and
 * the chart asserted half a year of price movement that had never happened.
 * On a storefront whose central claim is that a discount here is provable, that
 * is the one thing this must not do.
 *
 * A product younger than two months therefore gets no history at all, and the
 * chart says so rather than inventing one.
 */
function synthesizePriceHistory(mrp: number, price: number, registeredAt: string): PricePoint[] {
  const now = new Date();
  const start = new Date(registeredAt);
  if (Number.isNaN(start.getTime())) return [];

  // One reading per elapsed month, plus today's — capped at two years.
  const elapsed = Math.min(monthsBetween(start, now), 23);
  if (elapsed < 1) return [];
  const n = elapsed + 1;

  const startPrice = Math.round(mrp * 0.9);
  const points: PricePoint[] = [];
  for (let i = 0; i < n; i++) {
    const f = i / (n - 1);
    const trend = startPrice + (price - startPrice) * f;
    const noise = (Math.sin(i * 1.7 + 0.5) * 0.03 + Math.cos(i * 0.9) * 0.02) * trend;
    const p = Math.max(Math.round((trend + noise) / 10) * 10, Math.round(price * 0.7));
    // Real month boundaries, so consecutive labels are genuinely different months.
    const d = new Date(start.getFullYear(), start.getMonth() + i, 1);
    points.push({
      t: d.toLocaleDateString("en-IN", { month: "short", year: "2-digit" }),
      price: p,
      iso: d.toISOString(),
    });
  }
  const last = points[points.length - 1];
  if (last) last.price = price;
  return points;
}

/** Default specs when no __cbExtras marker is present on the product. */
function synthesizeSpecifications(
  categorySlug: string,
  brand: string,
  title: string,
  subcategory: string,
): SpecGroup[] {
  const catName = CATEGORIES.find((c) => c.slug === categorySlug)?.name ?? categorySlug;
  return [
    {
      group: "General",
      items: [
        { label: "Brand", value: brand },
        { label: "Model", value: title },
        { label: "Category", value: catName },
        { label: "Type", value: subcategory },
        { label: "Country of origin", value: "India" },
      ],
    },
    {
      group: "Box & support",
      items: [
        { label: "In the box", value: `1 × ${subcategory}, user guide, warranty card` },
        { label: "Returns", value: "7-day easy returns" },
        { label: "Support", value: "24×7 CogniBazaar care" },
      ],
    },
  ];
}

async function get<T>(path: string, revalidate = REVALIDATE_SECONDS): Promise<T | null> {
  try {
    const res = await fetch(`${serverApiBase()}${path}`, { next: { revalidate } });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    // API unreachable (e.g. static build without the API up) — caller falls back.
    return null;
  }
}

export type StoreStats = {
  products: number;
  sellers: number;
  categories: number;
  avgRating: number | null;
};

/** Real storefront counts for honest marketing numbers — always fresh. */
export async function fetchStats(): Promise<StoreStats | null> {
  try {
    const res = await fetch(`${serverApiBase()}/api/catalog/stats`, { cache: "no-store" });
    if (!res.ok) return null;
    return (await res.json()) as StoreStats;
  } catch {
    return null;
  }
}

// ── Live products (GET /api/catalog/products) ──

export type LiveProductRow = {
  id: string;
  slug: string;
  title: string;
  brand: string;
  categorySlug: string;
  subcategory: string;
  emoji: string;
  price: number;
  mrp: number;
  discountPct: number;
  rating: number;
  ratingCount: number;
  stock: number;
  inStock: boolean;
  highlights: string[];
  variants: unknown[];
  /**
   * Server-resolved gallery. Imagery used to be invented here in the browser,
   * which is why order history and the seller portal could never show the same
   * picture — they had no way to run this code. The API owns it now; the local
   * synthesis below is only a fallback for the offline seed catalogue.
   */
  images?: string[];
  sellerId: string;
  sellerName: string | null;
  registeredAt: string;
};

type ProductsResponse = { total: number; page: number; limit: number; items: LiveProductRow[] };

const PAGE_LIMIT = 60;
const MAX_PAGES = 5; // hard cap — 300 rows is plenty for any storefront listing

/**
 * Fetch live rows for a query, following pagination up to MAX_PAGES.
 * Returns null when the API is unreachable (callers fall back to the seed).
 */
export async function fetchLiveProducts(
  params: Record<string, string> = {},
): Promise<LiveProductRow[] | null> {
  const rows: LiveProductRow[] = [];
  for (let page = 1; page <= MAX_PAGES; page++) {
    const qs = new URLSearchParams({ ...params, limit: String(PAGE_LIMIT), page: String(page) });
    const res = await get<ProductsResponse>(`/api/catalog/products?${qs.toString()}`);
    if (!res) return page === 1 ? null : rows;
    rows.push(...res.items);
    if (rows.length >= res.total || res.items.length < PAGE_LIMIT) break;
  }
  return rows;
}

const FALLBACK_GRADIENT = "bg-gradient-to-br from-violet-500/25 to-indigo-500/25";

/** Deterministic seed for image pools (same input → same photos, safe for ISR). */
function hashSeed(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

/**
 * Synthesize a full web Product for an API row with no seed counterpart
 * (e.g. a product a seller created after launch). Presentation fields
 * (images/gradient) come from the same deterministic pools the seed uses.
 */
function fromLiveRow(row: LiveProductRow): Product {
  const category = CATEGORIES.find((c) => c.slug === row.categorySlug);
  const { variants, extras } = decodeVariants(row.variants);
  const normalizedRegisteredAt =
    typeof row.registeredAt === "string"
      ? row.registeredAt
      : new Date(row.registeredAt).toISOString();
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    brand: row.brand,
    categorySlug: row.categorySlug,
    subcategory: row.subcategory,
    emoji: row.emoji || "📦",
    gradient: category?.gradient ?? FALLBACK_GRADIENT,
    images: row.images?.length
      ? row.images
      : extras.images?.length
        ? extras.images
        : imagesFor(row.categorySlug, row.subcategory, hashSeed(row.id)),
    price: row.price,
    mrp: row.mrp,
    rating: row.rating,
    ratingCount: row.ratingCount,
    inStock: row.inStock,
    stock: row.stock,
    fastDelivery: true,
    assured: false,
    registeredAt: normalizedRegisteredAt,
    priceHistory: synthesizePriceHistory(row.mrp, row.price, normalizedRegisteredAt),
    description: "",
    highlights: row.highlights ?? [],
    specifications: extras.specifications?.length
      ? extras.specifications
      : synthesizeSpecifications(row.categorySlug, row.brand, row.title, row.subcategory),
    showcase: extras.showcase ?? [],
    variants,
    colors: extras.colors?.length ? extras.colors : undefined,
    sizes: extras.sizes?.length ? extras.sizes : undefined,
    sellerId: row.sellerId,
    sellerName: row.sellerName ?? "CogniBazaar seller",
  };
}

// ── Live product detail (GET /api/catalog/products/:idOrSlug) ──

export type LiveReview = {
  id: string;
  author: string;
  rating: number;
  title: string;
  body: string;
  date: string;
};

export type LiveProductDetail = LiveProductRow & {
  priceHistory: { date: string; price: number }[];
  reviews: LiveReview[];
};

export function fetchLiveProduct(idOrSlug: string): Promise<LiveProductDetail | null> {
  return get<LiveProductDetail>(`/api/catalog/products/${encodeURIComponent(idOrSlug)}`);
}

/** Map API price points to the chart's shape (label + iso). */
function toWebHistory(points: { date: string; price: number }[]): PricePoint[] {
  return points.map((p) => {
    const d = new Date(p.date);
    return {
      t: d.toLocaleDateString("en-IN", { month: "short", year: "2-digit" }),
      price: p.price,
      iso: d.toISOString(),
    };
  });
}

/**
 * Merge a live product detail over its seed twin (presentation from seed,
 * runtime fields + real price history from the API). No twin → synthesized.
 */
export function mergeLiveProduct(seed: Product | null, detail: LiveProductDetail): Product {
  const history = detail.priceHistory?.length ? toWebHistory(detail.priceHistory) : [];
  // The chart needs ≥2 points — fall back to the base (seed or synthesised)
  // when the API returns fewer (e.g. a freshly-created product with only the
  // opening price point).
  const enough = history.length >= 2;
  const base = seed ? overlayRow(seed, detail) : fromLiveRow(detail);
  return { ...base, priceHistory: enough ? history : base.priceHistory };
}

/**
 * Merge live API rows over the static seed:
 * - live row with a seed twin (by id, then slug) → seed presentation + live
 *   runtime fields (price/stock/rating/title/brand);
 * - live row without a twin → synthesized Product;
 * - seed products absent from the live set are DROPPED (deleted/suspended).
 */
export function mergeLiveCatalog(seed: Product[], live: LiveProductRow[]): Product[] {
  const byId = new Map(seed.map((p) => [p.id, p]));
  const bySlug = new Map(seed.map((p) => [p.slug, p]));
  return live.map((row) => {
    const twin = byId.get(row.id) ?? bySlug.get(row.slug);
    if (!twin) return fromLiveRow(row);
    return overlayRow(twin, row);
  });
}

/** Live runtime fields + any seller-edited extras over the seed presentation. */
function overlayRow(twin: Product, row: LiveProductRow): Product {
  const { variants, extras } = decodeVariants(row.variants);
  return {
    ...twin,
    id: row.id,
    slug: row.slug,
    title: row.title,
    brand: row.brand,
    price: row.price,
    mrp: row.mrp,
    rating: row.rating,
    ratingCount: row.ratingCount,
    stock: row.stock,
    inStock: row.inStock,
    highlights: row.highlights?.length ? row.highlights : twin.highlights,
    variants: variants.length ? variants : twin.variants,
    images: row.images?.length ? row.images : extras.images?.length ? extras.images : twin.images,
    specifications: extras.specifications?.length ? extras.specifications : twin.specifications,
    showcase: extras.showcase?.length ? extras.showcase : twin.showcase,
    colors: extras.colors?.length ? extras.colors : twin.colors,
    sizes: extras.sizes?.length ? extras.sizes : twin.sizes,
  };
}
