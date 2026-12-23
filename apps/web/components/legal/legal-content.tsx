import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { legalFacts } from "./legal-facts";
import { POLICIES } from "./policies";
import type { PolicyContentProps } from "./policies";

/**
 * Compact policy directory — used by the in-account legal view. The full
 * documents live at /legal/<slug> (see components/legal/policies.tsx).
 */
export function LegalContent({ company }: PolicyContentProps) {
  const COMPANY = legalFacts(company);
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        {POLICIES.map((p) => (
          <Link
            key={p.slug}
            href={`/legal/${p.slug}`}
            className="group rounded-2xl border border-border bg-card/40 p-4 transition hover:border-primary/40"
          >
            <h2 className="text-sm font-semibold">{p.title}</h2>
            <p className="mt-1 text-xs text-muted-foreground">{p.description}</p>
            <span className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-primary">
              Read <ArrowRight className="size-3 transition group-hover:translate-x-0.5" />
            </span>
          </Link>
        ))}
      </div>
      <p className="text-xs text-muted-foreground">
        {COMPANY.legalName} · CIN: {COMPANY.cin} · {COMPANY.registeredAddress}
      </p>
    </div>
  );
}
