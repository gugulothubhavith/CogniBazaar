import { CATEGORIES } from "@/lib/categories";
import {
  type PricePoint,
  type Product,
  type ProductColor,
  STORE,
  type SizeStock,
} from "@/lib/data/catalog";

export type { ProductColor };

/** Clean size rows (drop blank labels) and round stock to a non-negative int. */
export function normalizeSizes(sizes: SizeStock[]): SizeStock[] {
  return sizes
    .map((s) => ({ label: s.label.trim(), stock: Math.max(0, Math.floor(s.stock || 0)) }))
    .filter((s) => s.label.length > 0);
}

/** Effective total stock for a draft: sum of sizes when present, else the flat field. */
export function draftStock(draft: Pick<ProductDraft, "stock" | "sizes">): number {
  const sizes = normalizeSizes(draft.sizes);
  if (sizes.length > 0) return sizes.reduce((n, s) => n + s.stock, 0);
  return Math.max(0, Math.floor(draft.stock || 0));
}

/** The editable subset of a Product captured by the seller editor. */
export type ProductDraft = {
  id?: string; // present when editing
  title: string;
  brand: string;
  categorySlug: string;
  subcategory: string;
  emoji: string;
  price: number;
  mrp: number;
  stock: number;
  /** Per-size stock. When non-empty, the flat `stock` is ignored (sum is used). */
  sizes: SizeStock[];
  images: string[];
  description: string;
  highlights: string[];
  specifications: Product["specifications"];
  variants: Product["variants"];
  /** Selectable colourways with swatches + optional per-colour image. */
  colors: ProductColor[];
  showcase: Product["showcase"];
};

const FALLBACK_GRADIENT = "bg-gradient-to-br from-violet-500/25 to-indigo-500/25";

export function slugify(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

/** A flat 2-point price history so PDP price tooling has something to render. */
function seedHistory(mrp: number, price: number): PricePoint[] {
  const now = new Date();
  const past = new Date(now);
  past.setMonth(past.getMonth() - 6);
  return [
    { t: "launch", price: mrp, iso: past.toISOString() },
    { t: "now", price, iso: now.toISOString() },
  ];
}

/**
 * Build a full Product from seller form input. Client-only (uses Date/random).
 * Reuses an existing id when editing a local product, otherwise mints `local-…`.
 */
export function buildLocalProduct(draft: ProductDraft): Product {
  const category = CATEGORIES.find((c) => c.slug === draft.categorySlug);
  const base = slugify(draft.title) || "product";
  const id = draft.id ?? `local-${base}-${Math.random().toString(36).slice(2, 8)}`;
  const sizes = normalizeSizes(draft.sizes);
  const stock = draftStock(draft);
  const images = draft.images.filter((u) => u.trim().length > 0);

  return {
    id,
    slug: base,
    title: draft.title.trim(),
    brand: draft.brand.trim() || "CogniBazaar",
    categorySlug: draft.categorySlug,
    subcategory: draft.subcategory.trim() || (category?.subcategories[0] ?? "General"),
    emoji: draft.emoji || "📦",
    gradient: category?.gradient ?? FALLBACK_GRADIENT,
    images,
    price: Math.max(0, Math.round(draft.price)),
    mrp: Math.max(Math.round(draft.mrp), Math.round(draft.price)),
    rating: 0,
    ratingCount: 0,
    inStock: stock > 0,
    stock,
    fastDelivery: true,
    assured: true,
    registeredAt: new Date().toISOString(),
    priceHistory: seedHistory(
      Math.max(draft.mrp, draft.price),
      Math.max(0, Math.round(draft.price)),
    ),
    description: draft.description.trim(),
    highlights: draft.highlights.filter((h) => h.trim().length > 0),
    specifications: draft.specifications,
    showcase: draft.showcase,
    variants: draft.variants,
    colors: draft.colors.filter((c) => c.name.trim().length > 0),
    sizes: sizes.length > 0 ? sizes : undefined,
    sellerId: STORE.id,
    sellerName: STORE.name,
  };
}

/**
 * On-device "AI" copy assist — drafts a description, highlights and SEO-friendly
 * meta from the structured fields the seller has already entered. Deterministic
 * (no network) so it works offline in the demo; swap for an LLM call in prod.
 */
export function aiDraft(
  d: Pick<ProductDraft, "title" | "brand" | "categorySlug" | "subcategory" | "price">,
): {
  description: string;
  highlights: string[];
  seoTitle: string;
  seoDescription: string;
} {
  const category = CATEGORIES.find((c) => c.slug === d.categorySlug);
  const name = d.title.trim() || "This product";
  const brand = d.brand.trim() || "CogniBazaar";
  const cat = (category?.name ?? d.categorySlug ?? "lifestyle").toLowerCase();
  const sub = d.subcategory.trim();
  const priceLine =
    d.price > 0 ? ` at an unbeatable ₹${Math.round(d.price).toLocaleString("en-IN")}` : "";

  const description =
    `${name} by ${brand} brings premium ${sub ? `${sub.toLowerCase()} ` : ""}${cat} performance to your everyday life${priceLine}. ` +
    `Thoughtfully engineered with quality materials and a refined finish, it balances durability, comfort and standout design. ` +
    `Backed by CogniBazaar Assured quality checks and fast delivery — a smart upgrade you'll notice from day one.`;

  const highlights = [
    `Premium ${brand} build quality`,
    sub ? `Designed for ${sub.toLowerCase()}` : `Versatile ${cat} essential`,
    "CogniBazaar Assured + fast delivery",
    "Backed by easy returns & buyer protection",
  ];

  const seoTitle = `${name} — ${brand} | Buy Online on CogniBazaar`.slice(0, 60);
  const seoDescription =
    `Shop ${name} by ${brand}${priceLine}. Genuine ${cat} product with CogniBazaar Assured quality, fast delivery & easy returns.`.slice(
      0,
      160,
    );

  return { description, highlights, seoTitle, seoDescription };
}

/** Derive an editable draft from an existing Product (for the edit flow). */
export function draftFromProduct(p: Product): ProductDraft {
  return {
    id: p.id,
    title: p.title,
    brand: p.brand,
    categorySlug: p.categorySlug,
    subcategory: p.subcategory,
    emoji: p.emoji,
    price: p.price,
    mrp: p.mrp,
    stock: p.stock,
    sizes: p.sizes ? p.sizes.map((s) => ({ ...s })) : [],
    images: [...p.images],
    description: p.description,
    highlights: [...p.highlights],
    specifications: p.specifications.map((g) => ({ ...g, items: g.items.map((i) => ({ ...i })) })),
    variants: p.variants.map((v) => ({ ...v, options: [...v.options] })),
    colors: p.colors ? p.colors.map((c) => ({ ...c })) : [],
    showcase: p.showcase.map((b) => ({ ...b })),
  };
}
