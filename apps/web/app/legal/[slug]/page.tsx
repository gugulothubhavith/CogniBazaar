import { LEGAL_LAST_UPDATED, POLICIES, getPolicy } from "@/components/legal/policies";
import { PolicyEffectiveDate, PolicyVersionHistory } from "@/components/legal/version-history";
import { getCompany } from "@/lib/data/company";
import { ChevronLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

export function generateStaticParams() {
  return POLICIES.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const policy = getPolicy(slug);
  // Settle the 404 before the document streams — see app/product/[id]/page.tsx.
  if (!policy) notFound();
  return {
    title: `${policy.title} · Legal`,
    description: policy.description,
  };
}

export default async function PolicyPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const policy = getPolicy(slug);
  if (!policy) notFound();

  const { Content } = policy;
  const company = await getCompany();

  return (
    <div className="container max-w-3xl py-12">
      <Link
        href="/legal"
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ChevronLeft className="size-4" /> All policies
      </Link>
      <h1 className="mt-4 font-display text-4xl font-bold">{policy.title}</h1>
      <div className="mt-2 space-y-0.5 text-muted-foreground">
        {/* Effective date comes from the version history where one exists, so
            it states when *this* version took force rather than when any file
            was last touched. */}
        <PolicyEffectiveDate slug={policy.slug} />
        <p className="text-sm">
          Last updated {LEGAL_LAST_UPDATED}
          {company.identity.legalName ? ` · ${company.identity.legalName}` : ""}
        </p>
      </div>
      <div className="mt-10">
        <Content company={company} />
      </div>

      <PolicyVersionHistory slug={policy.slug} />

      <nav className="mt-12 border-t border-border pt-6">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Other policies
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          {POLICIES.filter((p) => p.slug !== policy.slug).map((p) => (
            <Link
              key={p.slug}
              href={`/legal/${p.slug}`}
              className="rounded-lg border border-border bg-card/40 px-3 py-1.5 text-xs hover:border-primary/40"
            >
              {p.title}
            </Link>
          ))}
        </div>
      </nav>
    </div>
  );
}
