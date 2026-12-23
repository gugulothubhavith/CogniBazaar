import type { Metadata } from "next";
import { ProductsManager } from "@/components/seller/products-manager";

export const metadata: Metadata = { title: "Seller · Products" };

export default function SellerProductsPage() {
  // The manager loads the signed-in seller's live catalog from the API.
  return <ProductsManager />;
}
