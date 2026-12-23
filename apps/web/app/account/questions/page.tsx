import { redirect } from "next/navigation";

// Cut for v1 — no product Q&A backend yet; hidden rather than shipped as a mock.
export default function QuestionsPage() {
  redirect("/account");
}
