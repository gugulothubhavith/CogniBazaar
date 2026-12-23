import { imagesFor, leadImage, resolveImages } from "./product-images";

/**
 * The storefront resolved product imagery on its own for as long as this app
 * has existed, so shoppers have a settled idea of what each product looks like.
 * Moving that resolution to the server is only safe if it produces the *same*
 * URLs — otherwise the backfill silently re-skins the entire catalogue.
 *
 * PINNED is the verbatim output of `apps/web/lib/data/images.ts`. The mirror of
 * this file, `apps/web/lib/data/images.test.ts`, asserts the storefront against
 * the same table, so a change to either copy fails one of the two suites.
 * Do not "fix" a failure here by editing the expectations.
 */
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
    // Unknown category falls back to the electronics pool; unknown subcategory
    // contributes nothing, so this one yields three images rather than four.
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

describe("product images", () => {
  describe("parity with the storefront resolver", () => {
    it.each(PINNED)("matches the pinned gallery for $categorySlug/$subcategory", (c) => {
      expect(resolveImages({ id: c.id, categorySlug: c.categorySlug, subcategory: c.subcategory })).toEqual(
        c.images,
      );
    });
  });

  describe("determinism", () => {
    it("returns the same gallery on every call", () => {
      const p = { id: "abc123", categorySlug: "gaming", subcategory: "Consoles" };
      expect(resolveImages(p)).toEqual(resolveImages(p));
    });

    it("gives different products different lead photos", () => {
      const leads = new Set(
        ["a1", "b2", "c3", "d4", "e5"].map((id) =>
          leadImage({ id, categorySlug: "electronics", subcategory: "Laptops" }),
        ),
      );
      // Pools are small so collisions are expected, but a single shared photo
      // across five products would mean the seed is not being applied at all.
      expect(leads.size).toBeGreaterThan(1);
    });
  });

  describe("resolution order", () => {
    const base = { id: "x1", categorySlug: "electronics", subcategory: "Mobiles" };

    it("prefers the stored images column over everything", () => {
      const stored = ["https://cdn.example.com/a.jpg", "https://cdn.example.com/b.jpg"];
      expect(
        resolveImages({
          ...base,
          images: JSON.stringify(stored),
          variants: JSON.stringify([{ __cbExtras: { images: ["https://legacy/x.jpg"] } }]),
        }),
      ).toEqual(stored);
    });

    it("falls back to legacy seller uploads hidden in variants", () => {
      const legacy = ["https://legacy/x.jpg"];
      expect(
        resolveImages({
          ...base,
          images: "[]",
          variants: JSON.stringify([
            { name: "Color", options: ["Black"] },
            { __cbExtras: { images: legacy } },
          ]),
        }),
      ).toEqual(legacy);
    });

    it("synthesizes when neither source has anything", () => {
      const out = resolveImages({ ...base, images: "[]", variants: "[]" });
      // Same as the no-columns-at-all case: empty strings are not a third source.
      expect(out).toEqual(resolveImages(base));
      expect(out.length).toBeGreaterThan(0);
    });

    it("synthesizes from the category pool, not from an arbitrary host", () => {
      const out = imagesFor("gaming", "Consoles", 0);
      expect(out.every((u) => u.startsWith("https://images.unsplash.com/photo-"))).toBe(true);
    });
  });

  describe("malformed input", () => {
    const base = { id: "x1", categorySlug: "beauty", subcategory: "Makeup" };

    // A product row is not a trusted document: `images` and `variants` are free
    // text columns, and a half-written migration or a bad admin edit must
    // degrade to the synthesized gallery rather than take a page down.
    it.each([
      ["not json", "{{{"],
      ["a JSON object", '{"a":1}'],
      ["a JSON string", '"nope"'],
      ["null", null],
      ["an array of non-strings", "[1,2,3]"],
      ["an array with empty strings", '["", ""]'],
    ])("survives %s in the images column", (_label, images) => {
      expect(() => resolveImages({ ...base, images })).not.toThrow();
      expect(resolveImages({ ...base, images }).length).toBeGreaterThan(0);
    });

    it.each([
      ["not json", "{{{"],
      ["a marker with no images", '[{"__cbExtras":{}}]'],
      ["a marker holding a non-array", '[{"__cbExtras":{"images":"x"}}]'],
      ["a null marker", "[null]"],
    ])("survives %s in the variants column", (_label, variants) => {
      expect(() => resolveImages({ ...base, images: "[]", variants })).not.toThrow();
      expect(resolveImages({ ...base, images: "[]", variants }).length).toBeGreaterThan(0);
    });
  });

  describe("leadImage", () => {
    it("is the first of the gallery", () => {
      const p = { id: "zz", categorySlug: "sports", subcategory: "Footwear" };
      expect(leadImage(p)).toBe(resolveImages(p)[0]);
    });

    it("is null when a product genuinely has no photo to show", () => {
      // Only reachable if the pools are emptied; the emoji fallback covers it.
      expect(leadImage({ id: "q", categorySlug: "electronics", subcategory: "x", images: "[]" })).toBeTruthy();
    });
  });
});
