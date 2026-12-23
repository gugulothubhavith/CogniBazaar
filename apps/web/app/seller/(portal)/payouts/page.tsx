import { Landmark, Wallet } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Seller · Payouts" };

export default function PayoutsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold">Payouts</h1>
        <p className="mt-1 text-muted-foreground">Settlements to your bank account.</p>
      </div>

      <div className="grid place-items-center rounded-2xl border border-dashed border-border px-6 py-16 text-center">
        <span className="grid size-14 place-items-center rounded-2xl bg-primary/15 text-primary">
          <Wallet className="size-7" />
        </span>
        <h2 className="mt-4 font-display text-xl font-bold">Automated payouts are coming soon</h2>
        <p className="mt-2 max-w-md text-sm text-muted-foreground">
          Bank settlements for delivered orders are being finalised with our payment partner. Until
          then, settlements are processed manually by the CogniBazaar team — reach out via Messages
          for a statement of your delivered-order earnings.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Button asChild variant="aurora">
            <Link href="/seller/messages">Contact support</Link>
          </Button>
          <Button asChild variant="secondary">
            <Link href="/seller/settings">
              <Landmark className="size-4" /> Verify bank details
            </Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
