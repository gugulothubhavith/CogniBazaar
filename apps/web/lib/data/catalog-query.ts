import type { Product } from "@/lib/data/catalog";
import { discountPct } from "@/lib/utils";

/** Parsed catalog filter parameters (shared by the server category page and the
 *  client overlay grid so seed products and local additions filter identically). */
export type CatalogParams = {
  min: number;
  max: number;
  minRating: number;
  minDiscount: number;
  brands: string[];
  sellers: string[];
  colors: string[];
  sizes: string[];
  subcategories: string[];
  stockOnly: boolean;
  assuredOnly: boolean;
};

export const EMPTY_PARAMS: CatalogParams = {
  min: 0,
  max: Number.POSITIVE_INFINITY,
  minRating: 0,
  minDiscount: 0,
  brands: [],
  sellers: [],
  colors: [],
  sizes: [],
  subcategories: [],
  stockOnly: false,
  assuredOnly: false,
};

/** Every query-string key the filters own, so "clear all" can be exhaustive. */
export const FILTER_KEYS = [
  "min",
  "max",
  "rating",
  "discount",
  "brand",
  "seller",
  "color",
  "size",
  "sub",
  "stock",
  "assured",
] as const;

const list = (v: string | undefined) => (v ?? "").split(",").filter(Boolean);

/** Build CatalogParams from a Next.js searchParams record. */
export function parseCatalogParams(
  sp: Record<string, string | string[] | undefined>,
): CatalogParams {
  const get = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : undefined);
  return {
    min: Number(get("min")) || 0,
    max: Number(get("max")) || Number.POSITIVE_INFINITY,
    minRating: Number(get("rating")) || 0,
    minDiscount: Number(get("discount")) || 0,
    brands: list(get("brand")),
    sellers: list(get("seller")),
    colors: list(get("color")),
    sizes: list(get("size")),
    subcategories: list(get("sub")),
    stockOnly: get("stock") === "1",
    assuredOnly: get("assured") === "1",
  };
}

// ── Per-dimension predicates ────────────────────────────────────────────────
//  Kept separate so facet counting can drop exactly one of them. A facet's
//  counts must ignore that facet's own selection, otherwise every unselected
//  option in it reads zero and the list looks broken.

const anyOf = (selected: string[], values: (string | undefined)[]) =>
  selected.length === 0 || values.some((v) => v && selected.includes(v));

const MATCHERS: Record<string, (p: Product, q: CatalogParams) => boolean> = {
  price: (p, q) => p.price >= q.min && p.price <= q.max,
  rating: (p, q) => p.rating >= q.minRating,
  discount: (p, q) => discountPct(p.mrp, p.price) >= q.minDiscount,
  brand: (p, q) => anyOf(q.brands, [p.brand]),
  seller: (p, q) => anyOf(q.sellers, [p.sellerName]),
  color: (p, q) =>
    anyOf(
      q.colors,
      (p.colors ?? []).map((c) => c.name),
    ),
  size: (p, q) =>
    anyOf(
      q.sizes,
      (p.sizes ?? []).map((s) => s.label),
    ),
  sub: (p, q) => anyOf(q.subcategories, [p.subcategory]),
  stock: (p, q) => (q.stockOnly ? p.inStock : true),
  assured: (p, q) => (q.assuredOnly ? p.assured : true),
};

const DIMENSIONS = Object.keys(MATCHERS);

function matches(p: Product, q: CatalogParams, except?: string): boolean {
  return DIMENSIONS.every((d) => d === except || MATCHERS[d](p, q));
}

/** Pure predicate: does this product satisfy every active filter? */
export function filterProducts(products: Product[], params: CatalogParams): Product[] {
  return products.filter((p) => matches(p, params));
}

// ── Facets ─────────────────────────────────────────────────────────────────

export type Facet = { value: string; count: number };

export type Facets = {
  brands: Facet[];
  sellers: Facet[];
  colors: Facet[];
  sizes: Facet[];
  subcategories: Facet[];
  /** Threshold → how many products clear it. */
  ratings: Record<number, number>;
  discounts: Record<number, number>;
  inStock: number;
  assured: number;
  priceMin: number;
  priceMax: number;
};

export const RATING_THRESHOLDS = [4, 3] as const;
export const DISCOUNT_THRESHOLDS = [10, 25, 50, 70] as const;

function tally(products: Product[], values: (p: Product) => (string | undefined)[]): Facet[] {
  const counts = new Map<string, number>();
  for (const p of products) {
    for (const v of values(p)) {
      if (v) counts.set(v, (counts.get(v) ?? 0) + 1);
    }
  }
  return [...counts.entries()]
    .map(([value, count]) => ({ value, count }))
    .sort((a, b) => b.count - a.count || a.value.localeCompare(b.value));
}

/**
 * How many products each filter option would leave.
 *
 * Every facet is counted against the *other* active filters only, which is what
 * makes multi-select useful: picking "Samsung" must not collapse the brand list
 * to a single row, but it should narrow the colour and price counts beside it.
 */
export function buildFacets(products: Product[], params: CatalogParams): Facets {
  const without = (dimension: string) => products.filter((p) => matches(p, params, dimension));
  const prices = products.map((p) => p.price);

  const threshold = <T extends number>(
    pool: Product[],
    steps: readonly T[],
    value: (p: Product) => number,
  ): Record<number, number> =>
    Object.fromEntries(steps.map((s) => [s, pool.filter((p) => value(p) >= s).length]));

  return {
    brands: tally(without("brand"), (p) => [p.brand]),
    sellers: tally(without("seller"), (p) => [p.sellerName]),
    colors: tally(without("color"), (p) => (p.colors ?? []).map((c) => c.name)),
    sizes: tally(without("size"), (p) => (p.sizes ?? []).map((s) => s.label)),
    subcategories: tally(without("sub"), (p) => [p.subcategory]),
    ratings: threshold(without("rating"), RATING_THRESHOLDS, (p) => p.rating),
    discounts: threshold(without("discount"), DISCOUNT_THRESHOLDS, (p) =>
      discountPct(p.mrp, p.price),
    ),
    inStock: without("stock").filter((p) => p.inStock).length,
    assured: without("assured").filter((p) => p.assured).length,
    priceMin: prices.length ? Math.min(...prices) : 0,
    priceMax: prices.length ? Math.max(...prices) : 0,
  };
}

export const SORTERS: Record<string, (a: Product, b: Product) => number> = {
  "price-asc": (a, b) => a.price - b.price,
  "price-desc": (a, b) => b.price - a.price,
  rating: (a, b) => b.rating - a.rating,
  discount: (a, b) => discountPct(b.mrp, b.price) - discountPct(a.mrp, a.price),
  newest: (a, b) => +new Date(b.registeredAt) - +new Date(a.registeredAt),
  relevance: (a, b) => b.ratingCount - a.ratingCount,
};

/** Pure sort matching the original inline category sort (defaults to relevance). */
export function sortProducts(products: Product[], sort: string): Product[] {
  return [...products].sort(SORTERS[sort] ?? SORTERS.relevance);
}
