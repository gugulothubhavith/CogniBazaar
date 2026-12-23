/**
 * Product imagery — the single source of truth.
 *
 * This used to live only in the storefront (`apps/web/lib/data/images.ts`),
 * which meant imagery existed nowhere the server could see it. Order history,
 * invoices, the seller portal and the admin control plane all had a product id
 * and no way to turn it into a picture, so every one of them printed the emoji
 * placeholder instead. Moving it here lets `Product.images` be populated once
 * and read by everybody.
 *
 * Resolution order for a product:
 *   1. `Product.images`      — the real column (seller uploads, backfill output)
 *   2. `__cbExtras.images`   — legacy seller edits smuggled into `variants`
 *   3. deterministic pools   — category/subcategory photos keyed off the id
 *
 * Step 3 reproduces what the storefront rendered before this column existed, so
 * backfilling changes no product's appearance.
 */

const U = (id: string, w = 1000) =>
  `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${w}&q=80`;

const CATEGORY_POOL: Record<string, string[]> = {
  electronics: [
    "1511707171634-5f897ff02aa9",
    "1496181133206-80ce9b88a853",
    "1505740420928-5e560c06d30e",
    "1526170375885-4d8ecf77b99f",
    "1517336714731-489689fd1ca8",
  ],
  fashion: [
    "1542291026-7eec264c27ff",
    "1551028719-00167b16eac5",
    "1539109136881-3be0616acf4b",
    "1523275335684-37898b6baf30",
    "1553062407-98eeb64c6a62",
  ],
  "home-kitchen": [
    "1556909114-f6e7ad7d3136",
    "1522771739844-6a9f6d5f14af",
    "1565538810643-b5bdb714032a",
    "1583847268964-b28dc8f51f92",
    "1567016432779-094069958ea5",
  ],
  grocery: [
    "1542838132-92c53300491e",
    "1607349913338-fca6f7fc42d0",
    "1474979266404-7eaacbcd87c5",
    "1556767576-5ec41e3239ea",
    "1543168256-418811576931",
  ],
  beauty: [
    "1596462502278-27bfdc403348",
    "1571781926291-c477ebfd024b",
    "1592945403244-b3fbafd7f539",
    "1512496015851-a90fb38ba796",
    "1620916566398-39f1143ab7be",
  ],
  sports: [
    "1571019613454-1cb2f99b2d8b",
    "1518611012118-696072aa579a",
    "1517836357463-d25dfeac3438",
    "1534438327276-14e5300c3a48",
    "1538805060514-97d9cc17730c",
  ],
  "toys-baby": [
    "1558877385-8c1b8e6f5b5d",
    "1515488042361-ee00e0ddd4e4",
    "1503454537195-1dcabb73ffb9",
    "1566576912321-d58ddd7a6088",
    "1596461404969-9ae70f2830c1",
  ],
  books: [
    "1512820790803-83ca734da794",
    "1524995997946-a1c2e315a42f",
    "1495446815901-a7297e633e8d",
    "1497633762265-9d179a990aa6",
    "1544716278-ca5e3f4abd8c",
  ],
  automotive: [
    "1503376780353-7e6692767b70",
    "1492144534655-ae79c964c9d7",
    "1583121274602-3e2820c69888",
    "1605559424843-9e4c228bf1c2",
    "1542362567-b07e54358753",
  ],
  health: [
    "1505751172876-fa1923c5c528",
    "1576091160550-2173dba999ef",
    "1559757148-5c350d0d3c56",
    "1471864190281-a93a3070b6de",
    "1550572017-edd951b55104",
  ],
  appliances: [
    "1571175443880-49e1d25b2bc5",
    "1556911220-bff31c812dba",
    "1593359677879-a4bb92f829d1",
    "1558618666-fcd25c85cd64",
    "1581092580497-e0d23cbdf1dc",
  ],
  gaming: [
    "1606144042614-b2417e99c4e3",
    "1538481199705-c710c4e965fc",
    "1605901309584-818e25960a8f",
    "1612287230202-1ff1d85d1bdf",
    "1593305841991-05c297ba4575",
  ],
};

const SUBCATEGORY: Record<string, string[]> = {
  mobiles: ["1511707171634-5f897ff02aa9", "1592899677977-9c10ca588bbd", "1510557880182-3d4d3cba35a5"],
  laptops: ["1496181133206-80ce9b88a853", "1517336714731-489689fd1ca8", "1541807084-5c52b6b3adef"],
  headphones: ["1505740420928-5e560c06d30e", "1583394838336-acd977736f90", "1546435770-a3e426bf472b"],
  cameras: ["1526170375885-4d8ecf77b99f", "1502920917128-1aa500764cbd", "1516035069371-29a1b244cc32"],
  wearables: ["1546868871-7041f2a55e12", "1434493789847-2f02dc6ca35d", "1579586337278-3befd40fd17a"],
  tablets: ["1544244015-0df4b3ffc6b0", "1561154464-82e9adf32764", "1585790050230-5dd28404ccb9"],
  footwear: ["1542291026-7eec264c27ff", "1460353581641-37baddab0fa2", "1595950653106-6c9ebd614d3a"],
  watches: ["1523275335684-37898b6baf30", "1524592094714-0f0654e20314", "1547996160-81dfa63595aa"],
  bags: ["1553062407-98eeb64c6a62", "1548036328-c9fa89d128fa", "1547949003-9792a18a2601"],
  makeup: ["1596462502278-27bfdc403348", "1512496015851-a90fb38ba796", "1571875257727-256c39da42af"],
  skincare: ["1571781926291-c477ebfd024b", "1620916566398-39f1143ab7be", "1556228720-195a672e8a03"],
  fragrance: ["1592945403244-b3fbafd7f539", "1541643600914-78b084683601", "1594035910387-fea47794261f"],
  cookware: ["1556909114-f6e7ad7d3136", "1584990347449-a2d4c2c9b6a5", "1631452180519-c014fe946bc7"],
  furniture: ["1583847268964-b28dc8f51f92", "1555041469-a586c61ea9bc", "1538688525198-9b88f6f53126"],
  lighting: ["1565538810643-b5bdb714032a", "1513506003901-1e6a229e2d15", "1507473885765-e6ed057f782c"],
  consoles: ["1606144042614-b2417e99c4e3", "1486401899868-0e435ed85128", "1607853202273-797f1c22a38e"],
  tvs: ["1593359677879-a4bb92f829d1", "1461151304267-38535e780c79", "1577979749830-f1d742b96791"],
  refrigerators: ["1571175443880-49e1d25b2bc5", "1536353284924-9220c464e262", "1610701596007-11502861dcfa"],
  beverages: ["1607349913338-fca6f7fc42d0", "1544787219-7f47ccb76574", "1497636577773-f1231844b336"],
  fiction: ["1512820790803-83ca734da794", "1544716278-ca5e3f4abd8c", "1474932430478-367dbb6832c1"],
};

/**
 * Must stay byte-identical to the storefront's `hashSeed`, or backfilling would
 * hand every existing product a different photo than the one shoppers have been
 * looking at. `product-images.spec.ts` pins the output.
 */
function hashSeed(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

function pick(pool: string[], seed: number, n: number): string[] {
  if (pool.length === 0) return [];
  const out: string[] = [];
  for (let i = 0; i < n; i++) out.push(pool[(seed + i) % pool.length] as string);
  return [...new Set(out)];
}

/** Deterministic gallery: a subcategory lead photo plus category-pool support shots. */
export function imagesFor(categorySlug: string, subcategory: string, seed: number): string[] {
  const subKey = subcategory.toLowerCase().replace(/[^a-z]+/g, "");
  const sub = SUBCATEGORY[subKey] ?? [];
  const cat = CATEGORY_POOL[categorySlug] ?? CATEGORY_POOL.electronics ?? [];
  const ids = [...new Set([...pick(sub, seed, 2), ...pick(cat, seed + 1, 3)])].slice(0, 4);
  return ids.map((id) => U(id));
}

/**
 * Deterministic gallery keyed off any stable identifier.
 *
 * `resolveImages` keys off the product id, but a product being created has no
 * id yet — the database mints the cuid. New listings key off their slug, which
 * is already unique and settled by that point.
 */
export function synthesizeGallery(categorySlug: string, subcategory: string, key: string): string[] {
  return imagesFor(categorySlug, subcategory, hashSeed(key));
}

/** Parse a JSON-encoded string[] column, tolerating nulls and malformed rows. */
function parseJsonStringArray(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((v): v is string => typeof v === "string" && v.length > 0);
  } catch {
    return [];
  }
}

/**
 * Seller edits made before `Product.images` existed were appended to the
 * `variants` array as a `{ __cbExtras: { images: [...] } }` marker (see the
 * storefront's `api-extras.ts`). Those uploads are real and must not be lost.
 */
function legacyExtrasImages(variants: string | null | undefined): string[] {
  if (!variants) return [];
  try {
    const parsed: unknown = JSON.parse(variants);
    if (!Array.isArray(parsed)) return [];
    for (const entry of parsed) {
      if (typeof entry !== "object" || entry === null) continue;
      const extras = (entry as Record<string, unknown>).__cbExtras;
      if (typeof extras !== "object" || extras === null) continue;
      const images = (extras as Record<string, unknown>).images;
      if (Array.isArray(images)) {
        return images.filter((v): v is string => typeof v === "string" && v.length > 0);
      }
    }
    return [];
  } catch {
    return [];
  }
}

export type ImageResolvable = {
  id: string;
  categorySlug: string;
  subcategory: string;
  images?: string | null;
  variants?: string | null;
};

/** Full gallery for a product, applying the resolution order above. */
export function resolveImages(product: ImageResolvable): string[] {
  const stored = parseJsonStringArray(product.images);
  if (stored.length > 0) return stored;

  const legacy = legacyExtrasImages(product.variants);
  if (legacy.length > 0) return legacy;

  return imagesFor(product.categorySlug, product.subcategory, hashSeed(product.id));
}

/** The one photo used for thumbnails: cart lines, order rows, admin tables. */
export function leadImage(product: ImageResolvable): string | null {
  return resolveImages(product)[0] ?? null;
}
