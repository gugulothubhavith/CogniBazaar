import { type Product, getAllProducts } from "@/lib/data/catalog";

/**
 * Static seed catalog used purely as a presentation fallback when merging the
 * seller's live API products (see lib/data/use-seller-products.ts). Runtime
 * truth — stock, price, existence — always comes from the API.
 */
export function getSellerProducts(): Product[] {
  return getAllProducts();
}
