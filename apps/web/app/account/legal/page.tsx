import { LegalContent } from "@/components/legal/legal-content";
import { LEGAL_LAST_UPDATED } from "@/components/legal/policies";
import { getCompany } from "@/lib/data/company";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Terms, Policies & Licenses" };

export default async function AccountLegalPage() {
  const company = await getCompany();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold">Terms, Policies & Licenses</h1>
        <p className="mt-1 text-muted-foreground">
          Last updated {LEGAL_LAST_UPDATED} · applies to customers and sellers.
        </p>
      </div>
      <LegalContent company={company} />
    </div>
  );
}
