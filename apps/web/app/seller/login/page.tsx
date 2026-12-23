import { redirect } from "next/navigation";

// Seller login is the unified login page with the seller role pre-selected.
export default function SellerLoginRedirect() {
  redirect("/login?role=seller");
}
