import { redirect } from "next/navigation";

// Cut for v1 — gift cards aren't purchasable yet; hidden rather than shipped as a mock.
export default function GiftCardsPage() {
  redirect("/");
}
