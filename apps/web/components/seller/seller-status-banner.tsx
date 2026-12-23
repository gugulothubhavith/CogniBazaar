"use client";

import { BadgeCheck, Ban, Clock, XCircle } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { isSellerProfile, useSellerMe } from "@/lib/data/use-seller";

const fmt = (d: string) =>
  new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

/** Shows the seller's onboarding/moderation status (approved/pending/rejected/suspended)
 *  with the admin's reason and suspension window. Rendered at the top of every portal page. */
export function SellerStatusBanner() {
  const { isAuthed, ready } = useAuth();
  const me = useSellerMe(ready && isAuthed);

  if (!ready || !isAuthed || !me.data || !isSellerProfile(me.data)) return null;
  const s = me.data;

  const base = "mb-6 flex items-start gap-3 rounded-2xl border p-4 text-sm";

  if (s.status === "approved") {
    return (
      <div className={`${base} border-success/40 bg-success/10 text-success`}>
        <BadgeCheck className="mt-0.5 size-5 shrink-0" />
        <p>
          <span className="font-semibold">Your store is approved and live.</span> Buyers can see and
          order your products.
        </p>
      </div>
    );
  }
  if (s.status === "pending") {
    return (
      <div className={`${base} border-warning/40 bg-warning/10 text-warning`}>
        <Clock className="mt-0.5 size-5 shrink-0" />
        <p>
          <span className="font-semibold">Pending admin approval.</span> You can prepare products,
          but they stay hidden from shoppers until an admin approves your store.
        </p>
      </div>
    );
  }
  if (s.status === "rejected") {
    return (
      <div className={`${base} border-destructive/40 bg-destructive/10 text-destructive`}>
        <XCircle className="mt-0.5 size-5 shrink-0" />
        <p>
          <span className="font-semibold">Your seller application was rejected.</span>
          {s.rejectReason ? ` Reason: ${s.rejectReason}` : ""} Update your details and contact
          support to re-apply.
        </p>
      </div>
    );
  }
  // suspended
  return (
    <div className={`${base} border-destructive/40 bg-destructive/10 text-destructive`}>
      <Ban className="mt-0.5 size-5 shrink-0" />
      <p>
        <span className="font-semibold">
          Your store is suspended {s.suspendedUntil ? `until ${fmt(s.suspendedUntil)}` : "permanently (full time)"}.
        </span>
        {s.suspendReason ? ` Reason: ${s.suspendReason}` : ""} Your products are hidden from shoppers
        during suspension.
      </p>
    </div>
  );
}
