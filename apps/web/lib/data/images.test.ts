import { describe, expect, it } from "vitest";
import { imagesFor } from "@/lib/data/images";

/**
 * Mirror of `apps/api/src/catalog/product-images.spec.ts`.
 *
 * Product imagery is now owned by the API (`Product.images`), and this module
 * survives only as the offline fallback for the static seed catalogue. Two
 * copies of the same resolver can drift apart without anything failing, and the
 * symptom would be subtle: a product whose photo changes depending on whether
 * the API answered. Both suites assert the same table so drift breaks a build.
 */
function hashSeed(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

const PINNED = [
  {
    id: "clx1234567890abcdef",
    categorySlug: "electronics",
    subcategory: "Mobiles",
    images: [
      "https://images.unsplash.com/photo-1592899677977-9c10ca588bbd?auto=format&fit=crop&w=1000&q=80",
      "https://images.unsplash.com/photo-1510557880182-3d4d3cba35a5?auto=format&fit=crop&w=1000&q=80",
      "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=1000&q=80",
      "https://images.unsplash.com/photo-1526170375885-4d8ecf77b99f?auto=format&fit=crop&w=1000&q=80",
    ],
  },
  {
    id: "ckzz000111222333",
    categorySlug: "fashion",
    subcategory: "Footwear",
    images: [
      "https://images.unsplash.com/photo-1460353581641-37baddab0fa2?auto=format&fit=crop&w=1000&q=80",
      "https://images.unsplash.com/photo-1595950653106-6c9ebd614d3a?auto=format&fit=crop&w=1000&q=80",
      "https://images.unsplash.com/photo-1539109136881-3be0616acf4b?auto=format&fit=crop&w=1000&q=80",
      "https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=1000&q=80",
    ],
  },
  {
    id: "p-books-3",
    categorySlug: "books",
    subcategory: "Fiction",
    images: [
      "https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?auto=format&fit=crop&w=1000&q=80",
      "https://images.unsplash.com/photo-1474932430478-367dbb6832c1?auto=format&fit=crop&w=1000&q=80",
      "https://images.unsplash.com/photo-1524995997946-a1c2e315a42f?auto=format&fit=crop&w=1000&q=80",
      "https://images.unsplash.com/photo-1495446815901-a7297e633e8d?auto=format&fit=crop&w=1000&q=80",
    ],
  },
  {
    id: "someid",
    categorySlug: "unknown-category",
    subcategory: "Nothing",
    images: [
      "https://images.unsplash.com/photo-1496181133206-80ce9b88a853?auto=format&fit=crop&w=1000&q=80",
      "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=1000&q=80",
      "https://images.unsplash.com/photo-1526170375885-4d8ecf77b99f?auto=format&fit=crop&w=1000&q=80",
    ],
  },
];

describe("imagesFor", () => {
  it.each(PINNED)("matches the API resolver for $categorySlug/$subcategory", (c) => {
    expect(imagesFor(c.categorySlug, c.subcategory, hashSeed(c.id))).toEqual(c.images);
  });

  it("is stable across calls", () => {
    expect(imagesFor("gaming", "Consoles", 7)).toEqual(imagesFor("gaming", "Consoles", 7));
  });

  it("never repeats a photo within one gallery", () => {
    const out = imagesFor("electronics", "Laptops", 3);
    expect(new Set(out).size).toBe(out.length);
  });
});
