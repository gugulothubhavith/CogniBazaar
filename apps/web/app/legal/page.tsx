import { LEGAL_LAST_UPDATED, POLICIES } from "@/components/legal/policies";
import { entityLine, formatAddress, getCompany } from "@/lib/data/company";
import { ArrowRight, FileText, Scale, ShieldCheck } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Terms, Policies & Licenses",
  description:
    "CogniBazaar legal hub — terms, privacy, refunds, shipping, seller agreement, grievance redressal, and open-source licenses.",
};

export default async function LegalPage() {
  const { identity, contacts } = await getCompany();
  const entity = entityLine(identity);
  const care = [
    contacts.customerCarePhone &&
      `Customer care: ${contacts.customerCarePhone}${
        contacts.customerCareHours ? ` (${contacts.customerCareHours})` : ""
      }`,
    contacts.supportEmail,
  ].filter(Boolean) as string[];

  return (
    <div className="container max-w-3xl py-12">
      <h1 className="font-display text-4xl font-bold">Terms, Policies & Licenses</h1>
      <p className="mt-2 text-muted-foreground">
        Last updated {LEGAL_LAST_UPDATED} · applies to customers and sellers.
      </p>

      <div className="mt-10 grid gap-4 sm:grid-cols-2">
        {POLICIES.map((p) => (
          <Link
            key={p.slug}
            href={`/legal/${p.slug}`}
            className="group rounded-2xl border border-border bg-card/40 p-5 transition hover:border-primary/40"
          >
            <div className="flex items-center gap-2">
              {p.slug === "grievance" ? (
                <Scale className="size-4 text-primary" />
              ) : p.slug === "privacy" ? (
                <ShieldCheck className="size-4 text-primary" />
              ) : (
                <FileText className="size-4 text-primary" />
              )}
              <h2 className="font-semibold">{p.title}</h2>
            </div>
            <p className="mt-2 text-sm text-muted-foreground">{p.description}</p>
            <span className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-primary">
              Read policy <ArrowRight className="size-3 transition group-hover:translate-x-0.5" />
            </span>
          </Link>
        ))}
      </div>

      {entity || care.length > 0 ? (
        <div className="mt-10 rounded-2xl border border-border bg-card/40 p-5 text-sm text-muted-foreground">
          {identity.legalName ? (
            <p className="font-semibold text-foreground">{identity.legalName}</p>
          ) : null}
          {identity.cin ? <p>CIN: {identity.cin}</p> : null}
          {identity.gstin ? <p>GSTIN: {identity.gstin}</p> : null}
          {formatAddress(identity.registeredAddress) ? (
            <p>{formatAddress(identity.registeredAddress)}</p>
          ) : null}
          {care.length > 0 ? <p className="mt-2">{care.join(" · ")}</p> : null}
        </div>
      ) : null}
    </div>
  );
}
