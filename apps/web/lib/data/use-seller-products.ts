"use client";

// Seller product CRUD against the real catalog API (replaces the old
// localStorage catalog overlay). Rich presentation fields ride inside the
// variants JSON via the api-extras envelope.
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";
import { encodeVariants } from "@/lib/data/api-extras";
import type { Product } from "@/lib/data/catalog";
import { getSellerProducts } from "@/lib/data/seller";
import { type LiveProductRow, mergeLiveCatalog } from "@/lib/data/live";
import type { ProductDraft } from "@/lib/data/product-factory";
import { draftStock, normalizeSizes } from "@/lib/data/product-factory";

type ProductsResponse = { total: number; items: LiveProductRow[] };

async function fetchSellerRows(sellerId: string): Promise<LiveProductRow[]> {
  const rows: LiveProductRow[] = [];
  for (let page = 1; page <= 5; page++) {
    const res = await apiFetch<ProductsResponse>(
      `/api/catalog/products?seller=${encodeURIComponent(sellerId)}&limit=60&page=${page}`,
      { auth: false },
    );
    rows.push(...res.items);
    if (rows.length >= res.total || res.items.length < 60) break;
  }
  return rows;
}

/** The seller's live catalog as full web Products (seed presentation merged). */
export function useSellerProducts(sellerId: string | undefined) {
  return useQuery({
    queryKey: ["seller-products", sellerId],
    queryFn: async () => mergeLiveCatalog(getSellerProducts(), await fetchSellerRows(sellerId as string)),
    enabled: !!sellerId,
  });
}

export function useInvalidateSellerProducts() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: ["seller-products"] });
}

/** Map an editor draft to the API create/update payload. */
export function draftToApiPayload(draft: ProductDraft) {
  const sizes = normalizeSizes(draft.sizes);
  return {
    title: draft.title.trim(),
    brand: draft.brand.trim() || "CogniBazaar",
    categorySlug: draft.categorySlug,
    subcategory: draft.subcategory.trim() || "General",
    emoji: draft.emoji || "📦",
    price: Math.max(0, Math.round(draft.price)),
    mrp: Math.max(Math.round(draft.mrp), Math.round(draft.price)),
    description: draft.description.trim(),
    stock: draftStock(draft),
    highlights: draft.highlights.filter((h) => h.trim().length > 0),
    variants: encodeVariants(draft.variants, {
      images: draft.images.filter((u) => u.trim().length > 0),
      specifications: draft.specifications,
      showcase: draft.showcase,
      colors: draft.colors.filter((c) => c.name.trim().length > 0),
      sizes,
    }),
  };
}

/** Map a full Product (e.g. after a bulk-stock edit) to an update payload. */
export function productToApiPayload(p: Product) {
  return {
    title: p.title,
    brand: p.brand,
    categorySlug: p.categorySlug,
    subcategory: p.subcategory,
    emoji: p.emoji,
    price: Math.round(p.price),
    mrp: Math.round(p.mrp),
    description: p.description,
    stock: p.stock,
    highlights: p.highlights,
    variants: encodeVariants(p.variants, {
      images: p.images,
      specifications: p.specifications,
      showcase: p.showcase,
      colors: p.colors ?? [],
      sizes: p.sizes ?? [],
    }),
  };
}

export function createSellerProduct(draft: ProductDraft) {
  return apiFetch<LiveProductRow>("/api/catalog/products", {
    method: "POST",
    body: draftToApiPayload(draft),
  });
}

export function updateSellerProduct(id: string, draft: ProductDraft) {
  return apiFetch<LiveProductRow>(`/api/catalog/products/${id}`, {
    method: "PATCH",
    body: draftToApiPayload(draft),
  });
}

/** Stock-only update used by the bulk stock grid. */
export function updateSellerProductStock(p: Product) {
  return apiFetch<LiveProductRow>(`/api/catalog/products/${p.id}`, {
    method: "PATCH",
    body: {
      stock: p.stock,
      variants: encodeVariants(p.variants, {
        images: p.images,
        specifications: p.specifications,
        showcase: p.showcase,
        colors: p.colors ?? [],
        sizes: p.sizes ?? [],
      }),
    },
  });
}

export function deleteSellerProduct(id: string) {
  return apiFetch<unknown>(`/api/catalog/products/${id}`, { method: "DELETE" });
}
