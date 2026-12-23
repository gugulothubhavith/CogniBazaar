/**
 * Backfill product imagery onto the columns that now own it.
 *
 * Before `Product.images` existed, the storefront invented each product's photos
 * on the fly from its category, subcategory and a hash of its id. Nothing
 * server-side could see them, so order history, the seller portal and the admin
 * tables all showed the emoji placeholder instead.
 *
 * This writes the *same* URLs the storefront was already rendering, so running
 * it changes no product's appearance — it only makes the value readable by
 * everyone. Order items get the lead photo frozen onto them, since an order is
 * a historical record and must not re-skin when a seller re-shoots a product.
 *
 * Idempotent: rows that already carry imagery are skipped, so this is safe to
 * re-run and safe to wire into deploys.
 *
 *   npm run db:backfill-images -w @cognibazaar/api
 *   npm run db:backfill-images -w @cognibazaar/api -- --force
 */
import { PrismaClient } from "@prisma/client";
import { leadImage, resolveImages } from "../src/catalog/product-images";

const prisma = new PrismaClient();

/** `--force` rewrites rows that already have imagery (use after changing pools). */
const FORCE = process.argv.includes("--force");

async function backfillProducts(): Promise<{ written: number; skipped: number }> {
  const products = await prisma.product.findMany({
    select: { id: true, categorySlug: true, subcategory: true, images: true, variants: true },
  });

  let written = 0;
  let skipped = 0;

  for (const p of products) {
    const existing = p.images && p.images !== "[]" ? p.images : null;
    if (existing && !FORCE) {
      skipped++;
      continue;
    }
    const images = resolveImages(p);
    if (images.length === 0) {
      skipped++;
      continue;
    }
    await prisma.product.update({ where: { id: p.id }, data: { images: JSON.stringify(images) } });
    written++;
  }

  return { written, skipped };
}

async function backfillOrderItems(): Promise<{ written: number; skipped: number }> {
  // Only rows still missing a snapshot: an order item's image is frozen at
  // purchase, so re-running must never overwrite one that already has a value.
  const items = await prisma.orderItem.findMany({
    where: FORCE ? {} : { image: null },
    select: {
      id: true,
      product: {
        select: { id: true, categorySlug: true, subcategory: true, images: true, variants: true },
      },
    },
  });

  let written = 0;
  let skipped = 0;

  for (const item of items) {
    const image = item.product ? leadImage(item.product) : null;
    if (!image) {
      skipped++;
      continue;
    }
    await prisma.orderItem.update({ where: { id: item.id }, data: { image } });
    written++;
  }

  return { written, skipped };
}

async function main() {
  console.log(`Backfilling product imagery${FORCE ? " (--force: rewriting existing rows)" : ""}…`);

  const products = await backfillProducts();
  console.log(`  products:    ${products.written} written, ${products.skipped} already had imagery`);

  const orderItems = await backfillOrderItems();
  console.log(`  order items: ${orderItems.written} written, ${orderItems.skipped} had no resolvable photo`);

  const remaining = await prisma.product.count({ where: { images: "[]" } });
  if (remaining > 0) {
    console.warn(`  ${remaining} product(s) still have no imagery — they will fall back to the emoji.`);
  }
  console.log("Done.");
}

main()
  .catch((err) => {
    console.error("Backfill failed:", err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
