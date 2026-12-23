import { redirect } from "next/navigation";

// Cut for v1 — no activity backend yet; hidden rather than shipped as a mock.
export default function ActivityPage() {
  redirect("/account");
}
