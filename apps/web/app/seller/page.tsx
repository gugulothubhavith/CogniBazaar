import { ArrowRight, BarChart3, LineChart, PackageCheck, Rocket, ShieldCheck, Store, Wallet } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { AuroraBackground } from "@/components/landing/aurora-background";
import { Reveal } from "@/components/landing/reveal";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Sell on CogniBazaar" };

const STATS = [
  { value: "2M+", label: "Active sellers" },
  { value: "₹0", label: "To get started" },
  { value: "24×7", label: "Seller support" },
  { value: "48 hrs", label: "Avg. payout" },
];

const STEPS = [
  { icon: Store, title: "Register your store", desc: "Sign up with your business details and GSTIN in minutes." },
  { icon: PackageCheck, title: "List your products", desc: "Add catalog, set prices, and manage inventory with bulk tools." },
  { icon: Wallet, title: "Get paid fast", desc: "Ship orders and receive secure payouts within 48 hours." },
];

const BENEFITS = [
  { icon: LineChart, title: "Price-history analytics", desc: "See how every product's price moved since launch and price competitively." },
  { icon: BarChart3, title: "Real-time dashboard", desc: "Live sales, orders, conversion and inventory health at a glance." },
  { icon: Rocket, title: "Reach millions", desc: "Tap into CogniBazaar's nationwide customer base from day one." },
  { icon: ShieldCheck, title: "Protected payments", desc: "Fraud screening and guaranteed, on-time settlements." },
];

export default function SellerLanding() {
  return (
    <>
      <section className="relative overflow-hidden">
        <AuroraBackground />
        <div className="absolute inset-0 -z-10 bg-grid mask-fade-b opacity-50" />
        <div className="container py-20 lg:py-28">
          <div className="mx-auto max-w-3xl text-center">
            <Reveal>
              <Badge variant="glass" className="mb-5 py-1.5">
                <Store className="size-3.5 text-primary" /> CogniBazaar for Business · B2B2C
              </Badge>
            </Reveal>
            <Reveal delay={0.05}>
              <h1 className="font-display text-5xl font-extrabold leading-tight tracking-tight sm:text-6xl">
                Sell on <span className="text-aurora">CogniBazaar</span>.
                <br />
                Grow without limits.
              </h1>
            </Reveal>
            <Reveal delay={0.1}>
              <p className="mx-auto mt-6 max-w-xl text-lg text-muted-foreground">
                Join thousands of retailers reaching millions of customers — with powerful analytics,
                fast payouts, and the price-history intelligence buyers love.
              </p>
            </Reveal>
            <Reveal delay={0.15}>
              <div className="mt-8 flex flex-wrap justify-center gap-3">
                <Button asChild variant="aurora" size="lg">
                  <Link href="/login?role=seller&mode=register">
                    Start selling <ArrowRight />
                  </Link>
                </Button>
                <Button asChild variant="glass" size="lg">
                  <Link href="/login?role=seller">Seller login</Link>
                </Button>
              </div>
            </Reveal>
            <Reveal delay={0.2}>
              <dl className="mx-auto mt-14 grid max-w-2xl grid-cols-2 gap-6 sm:grid-cols-4">
                {STATS.map((s) => (
                  <div key={s.label}>
                    <dt className="font-display text-3xl font-bold">{s.value}</dt>
                    <dd className="text-sm text-muted-foreground">{s.label}</dd>
                  </div>
                ))}
              </dl>
            </Reveal>
          </div>
        </div>
      </section>

      <section className="container py-16">
        <Reveal className="mb-10 text-center">
          <h2 className="font-display text-3xl font-bold sm:text-4xl">Start selling in 3 steps</h2>
        </Reveal>
        <div className="grid gap-6 md:grid-cols-3">
          {STEPS.map((s, i) => (
            <Reveal key={s.title} delay={i * 0.05}>
              <div className="relative h-full rounded-3xl border border-border bg-card/40 p-7">
                <span className="absolute right-6 top-6 font-display text-5xl font-extrabold text-primary/10">
                  {i + 1}
                </span>
                <span className="grid size-12 place-items-center rounded-2xl bg-primary/15 text-primary [&_svg]:size-6">
                  <s.icon />
                </span>
                <h3 className="mt-4 font-display text-xl font-bold">{s.title}</h3>
                <p className="mt-2 text-sm text-muted-foreground">{s.desc}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      <section className="container py-16">
        <Reveal className="mb-10 text-center">
          <Badge variant="glass" className="mb-3">Why sell with us</Badge>
          <h2 className="font-display text-3xl font-bold sm:text-4xl">Everything you need to win</h2>
        </Reveal>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {BENEFITS.map((b, i) => (
            <Reveal key={b.title} delay={i * 0.04}>
              <div className="h-full rounded-2xl border border-border bg-card/40 p-6">
                <span className="grid size-11 place-items-center rounded-xl bg-accent/15 text-accent [&_svg]:size-5">
                  <b.icon />
                </span>
                <h3 className="mt-4 font-semibold">{b.title}</h3>
                <p className="mt-1.5 text-sm text-muted-foreground">{b.desc}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      <section className="container pb-24">
        <Reveal>
          <div className="rounded-3xl border border-border bg-card/40 p-8 text-center">
            <h3 className="font-display text-xl font-bold">Try the seller experience</h3>
            <p className="mt-2 text-muted-foreground">Use these demo retailer credentials to log in.</p>
            <div className="mx-auto mt-4 inline-flex flex-col gap-1 rounded-xl border border-dashed border-border bg-secondary/40 px-5 py-3 text-sm font-mono">
              <span>seller@cognibazaar.dev</span>
              <span>Seller@1234</span>
            </div>
            <div className="mt-6">
              <Button asChild variant="aurora" size="lg">
                <Link href="/login?role=seller">
                  Go to seller login <ArrowRight />
                </Link>
              </Button>
            </div>
          </div>
        </Reveal>
      </section>
    </>
  );
}
