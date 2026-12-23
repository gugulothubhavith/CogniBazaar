import { ArrowRight, Check, Wallet } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { AuroraBackground } from "@/components/landing/aurora-background";
import { Reveal } from "@/components/landing/reveal";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Pricing & Fees — Sell on CogniBazaar" };

const PLANS = [
  {
    name: "Starter",
    price: "₹0",
    cadence: "/month",
    tagline: "For new sellers finding their feet.",
    highlight: false,
    features: [
      "List up to 50 products",
      "Standard category commission",
      "Payouts within 7 days",
      "Basic sales dashboard",
      "Email support",
    ],
  },
  {
    name: "Growth",
    price: "₹1,499",
    cadence: "/month",
    tagline: "For scaling retailers who want more reach.",
    highlight: true,
    features: [
      "Unlimited product listings",
      "Reduced commission (−2%)",
      "Payouts within 48 hours",
      "Price-history analytics",
      "Priority 24×7 support",
      "Featured placement credits",
    ],
  },
  {
    name: "Enterprise",
    price: "Custom",
    cadence: "",
    tagline: "For high-volume brands & distributors.",
    highlight: false,
    features: [
      "Everything in Growth",
      "Lowest negotiated commission",
      "Same-day payouts",
      "Dedicated account manager",
      "API & bulk catalog tools",
      "Custom integrations",
    ],
  },
];

const COMMISSIONS: [string, string][] = [
  ["Electronics", "6%"],
  ["Fashion", "12%"],
  ["Home & Kitchen", "10%"],
  ["Beauty", "11%"],
  ["Grocery", "5%"],
  ["Books", "8%"],
  ["Appliances", "7%"],
  ["Everything else", "9%"],
];

export default function SellerPricingPage() {
  return (
    <div>
      <section className="relative overflow-hidden border-b border-border">
        <AuroraBackground />
        <div className="absolute inset-0 -z-10 bg-grid mask-fade-b opacity-40" />
        <div className="container py-16 text-center lg:py-20">
          <Reveal>
            <Badge variant="glass" className="mb-4 py-1.5">
              <Wallet className="size-3.5 text-primary" /> Transparent pricing
            </Badge>
          </Reveal>
          <Reveal delay={0.05}>
            <h1 className="font-display text-4xl font-extrabold leading-tight tracking-tight sm:text-6xl">
              Simple, fair <span className="text-aurora">pricing</span>
            </h1>
          </Reveal>
          <Reveal delay={0.1}>
            <p className="mx-auto mt-4 max-w-xl text-lg text-muted-foreground">
              No setup fees, no surprises. Start free and pay only when you sell — with clear,
              category-based commissions you can see before you list.
            </p>
          </Reveal>
        </div>
      </section>

      <section className="container py-14">
        <div className="grid gap-6 lg:grid-cols-3">
          {PLANS.map((plan, i) => (
            <Reveal key={plan.name} delay={i * 0.05}>
              <div
                className={`relative flex h-full flex-col rounded-3xl border p-7 ${
                  plan.highlight
                    ? "border-primary/60 bg-primary/[0.06] shadow-2xl"
                    : "border-border bg-card/40"
                }`}
              >
                {plan.highlight && (
                  <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-primary px-3 py-1 text-xs font-semibold text-primary-foreground">
                    Most popular
                  </span>
                )}
                <h3 className="font-display text-xl font-bold">{plan.name}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{plan.tagline}</p>
                <div className="mt-5 flex items-baseline gap-1">
                  <span className="font-display text-4xl font-extrabold">{plan.price}</span>
                  <span className="text-sm text-muted-foreground">{plan.cadence}</span>
                </div>
                <ul className="mt-6 space-y-3 text-sm">
                  {plan.features.map((f) => (
                    <li key={f} className="flex items-start gap-2.5">
                      <Check className="mt-0.5 size-4 shrink-0 text-success" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
                <div className="mt-7 pt-2">
                  <Button
                    asChild
                    variant={plan.highlight ? "aurora" : "glass"}
                    className="w-full"
                  >
                    <Link href="/login?role=seller&mode=register">
                      {plan.name === "Enterprise" ? "Contact sales" : "Get started"}
                    </Link>
                  </Button>
                </div>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      <section className="container max-w-3xl py-10">
        <Reveal>
          <h2 className="mb-2 font-display text-2xl font-bold">Category commissions</h2>
          <p className="mb-6 text-muted-foreground">
            Commission is charged only on successful sales, deducted automatically before payout.
          </p>
          <div className="overflow-hidden rounded-2xl border border-border">
            <table className="w-full text-sm">
              <thead className="bg-secondary/40 text-left">
                <tr>
                  <th className="px-4 py-3 font-semibold">Category</th>
                  <th className="px-4 py-3 font-semibold">Commission</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {COMMISSIONS.map(([cat, rate]) => (
                  <tr key={cat}>
                    <td className="px-4 py-3">{cat}</td>
                    <td className="px-4 py-3 font-medium text-primary">{rate}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Reveal>
      </section>

      <section className="container pb-24">
        <Reveal>
          <div className="rounded-3xl border border-border bg-card/40 p-8 text-center">
            <h3 className="font-display text-xl font-bold">Ready to grow your business?</h3>
            <p className="mt-2 text-muted-foreground">
              Join thousands of retailers selling on CogniBazaar.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Button asChild variant="aurora" size="lg">
                <Link href="/login?role=seller&mode=register">
                  Start selling <ArrowRight />
                </Link>
              </Button>
              <Button asChild variant="glass" size="lg">
                <Link href="/seller/grow">See success stories</Link>
              </Button>
            </div>
          </div>
        </Reveal>
      </section>
    </div>
  );
}
