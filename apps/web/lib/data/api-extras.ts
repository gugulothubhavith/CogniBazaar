// The API's Product.variants column is an opaque JSON array. We piggyback the
// rich presentation fields the API has no columns for (images, specifications,
// showcase, colours, per-size stock) as a single marker element so seller
// edits persist server-side without a schema migration. Both storefront and
// seller portal decode through this module, so the marker never leaks to UI.
import type { Product, SizeStock, Variant } from "@/lib/data/catalog";

const EXTRAS_KEY = "__cbExtras";

export type ProductExtras = {
  images?: string[];
  specifications?: Product["specifications"];
  showcase?: Product["showcase"];
  colors?: NonNullable<Product["colors"]>;
  sizes?: SizeStock[];
};

type ExtrasMarker = { [EXTRAS_KEY]: ProductExtras };

function isMarker(v: unknown): v is ExtrasMarker {
  return typeof v === "object" && v !== null && EXTRAS_KEY in v;
}

function isVariant(v: unknown): v is Variant {
  return (
    typeof v === "object" &&
    v !== null &&
    typeof (v as Variant).name === "string" &&
    Array.isArray((v as Variant).options)
  );
}

/** Append the extras marker to a plain variants list for persistence. */
export function encodeVariants(variants: Variant[], extras: ProductExtras): unknown[] {
  const clean = variants.filter((v) => v.name.trim().length > 0);
  const hasExtras = Object.values(extras).some((v) => Array.isArray(v) && v.length > 0);
  return hasExtras ? [...clean, { [EXTRAS_KEY]: extras }] : clean;
}

/** Split a raw variants payload into UI variants + extras (marker stripped). */
export function decodeVariants(raw: unknown[] | undefined | null): {
  variants: Variant[];
  extras: ProductExtras;
} {
  const list = Array.isArray(raw) ? raw : [];
  const marker = list.find(isMarker);
  return {
    variants: list.filter(isVariant),
    extras: marker ? marker[EXTRAS_KEY] : {},
  };
}
