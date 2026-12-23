import { redirect } from "next/navigation";

// Cut for v1 — no saved-cards/gift-card backend yet; hidden rather than shipped as a mock.
export default function CardsPage() {
  redirect("/account");
}
