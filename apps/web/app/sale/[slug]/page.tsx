import { AuroraBackground } from "@/components/landing/aurora-background";
import { Reveal } from "@/components/landing/reveal";
import { SaleCountdown } from "@/components/sale/sale-countdown";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ArrowRight, Sparkles, Tag, Timer } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { serverApiBase } from "@/lib/api-base";

type Sale = {
  id: string;
  name: string;
  slug: string;
  kind: string;
  theme: string;
  description?: string | null;
  discountPct: number;
  landingHeadline?: string | null;
  landingSub?: string | null;
  startsAt?: string | null;
  endsAt?: string | null;
};

/** Fetch a sale by slug. Returns null on 404 / network error so we can notFound(). */
async function getSale(slug: string): Promise<Sale | null> {
  try {
    const res = await fetch(`${serverApiBase()}/api/sales/${encodeURIComponent(slug)}`, {
      // Revalidate periodically — sales are admin-managed and time-bound.
      next: { revalidate: 30 },
    });
    if (!res.ok) return null;
    return (await res.json()) as Sale;
  } catch {
    return null;
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const sale = await getSale(slug);
  // Settle the 404 before the document streams — see app/product/[id]/page.tsx.
  // Returning a bare "Sale" title here let the response go out as 200 and the
  // component's notFound() below could then only replace the body.
  if (!sale) notFound();
  const title = sale.landingHeadline ?? sale.name;
  return {
    title: `${title} — up to ${Math.round(sale.discountPct)}% off`,
    description: sale.landingSub ?? sale.description ?? undefined,
  };
}

export default async function SaleLandingPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const sale = await getSale(slug);
  if (!sale) notFound();

  const headline = sale.landingHeadline ?? sale.name;
  const sub = sale.landingSub ?? sale.description ?? "Limited-time savings across the marketplace.";
  const pct = Math.round(sale.discountPct);

  return (
    <div>
      {/* ───────────────────────── Themed hero ───────────────────────── */}
      <section
        className={`relative overflow-hidden border-b border-border bg-gradient-to-br ${sale.theme} text-white`}
      >
        <div className="absolute inset-0 bg-grid opacity-20" />
        <div className="container relative py-16 lg:py-24">
          <div className="flex flex-col items-start gap-8 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-2xl">
              <span className="mb-4 inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold backdrop-blur">
                <Sparkles className="size-3.5" /> {sale.kind.replace(/_/g, " ")} · live now
              </span>
              <h1 className="font-display text-4xl font-extrabold leading-[1.05] tracking-tight drop-shadow sm:text-6xl">
                {headline}
              </h1>
              <p className="mt-5 max-w-lg text-lg text-white/90">{sub}</p>
              {pct > 0 && (
                <p className="mt-6 font-display text-2xl font-bold sm:text-3xl">
                  Up to{" "}
                  <span className="rounded-lg bg-white px-2 py-0.5 text-black">{pct}% OFF</span>
                </p>
              )}
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Button asChild size="lg" className="bg-white text-black hover:bg-white/90">
                  <Link href="/deals">
                    Shop the sale <ArrowRight />
                  </Link>
                </Button>
                <Button
                  asChild
                  size="lg"
                  variant="glass"
                  className="border-white/30 text-white hover:bg-white/10"
                >
                  <Link href="/categories">Browse categories</Link>
                </Button>
              </div>
            </div>

            {sale.endsAt && (
              <div className="rounded-3xl border border-white/20 bg-black/20 p-6 text-center backdrop-blur">
                <p className="inline-flex items-center gap-2 text-sm font-semibold text-white/85">
                  <Timer className="size-4" /> Sale ends in
                </p>
                <SaleCountdown to={sale.endsAt} className="mt-4 justify-center" />
              </div>
            )}
          </div>
        </div>
      </section>

      {/* ───────────────────── About the sale ───────────────────── */}
      <section className="relative overflow-hidden">
        <AuroraBackground />
        <div className="container py-16 lg:py-20">
          <Reveal className="mx-auto max-w-2xl text-center">
            <Badge variant="glass" className="mb-4 py-1.5">
              <Tag className="size-3.5 text-primary" /> Why you'll love this sale
            </Badge>
            <h2 className="font-display text-3xl font-bold sm:text-4xl">{sale.name}</h2>
            <p className="mt-4 text-muted-foreground">{sale.description ?? sub}</p>
          </Reveal>

          <div className="mx-auto mt-12 grid max-w-4xl gap-4 sm:grid-cols-3">
            {[
              {
                icon: <Tag className="size-5" />,
                title: "Deep discounts",
                desc: `Save up to ${pct}% across thousands of products.`,
              },
              {
                icon: <Timer className="size-5" />,
                title: "Limited time",
                desc: "Prices snap back when the timer hits zero.",
              },
              {
                icon: <Sparkles className="size-5" />,
                title: "Curated picks",
                desc: "Hand-selected deals with real price history.",
              },
            ].map((f) => (
              <Reveal key={f.title}>
                <div className="flex h-full flex-col gap-3 rounded-3xl border border-border bg-card/40 p-6">
                  <span className="grid size-12 place-items-center rounded-2xl bg-primary/15 text-primary">
                    {f.icon}
                  </span>
                  <h3 className="font-display text-lg font-bold">{f.title}</h3>
                  <p className="text-sm text-muted-foreground">{f.desc}</p>
                </div>
              </Reveal>
            ))}
          </div>

          <Reveal className="mx-auto mt-12 max-w-xl text-center">
            <Button asChild variant="aurora" size="lg">
              <Link href="/deals">
                Start saving now <ArrowRight />
              </Link>
            </Button>
          </Reveal>
        </div>
      </section>
    </div>
  );
}
