import { ArrowRight, Quote, Sprout, TrendingUp, Users } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { AuroraBackground } from "@/components/landing/aurora-background";
import { Reveal } from "@/components/landing/reveal";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Grow with Us — Seller success on CogniBazaar" };

const METRICS = [
  { icon: TrendingUp, value: "3.2×", label: "Avg. revenue growth in year one" },
  { icon: Users, value: "50M+", label: "Monthly shoppers reached" },
  { icon: Sprout, value: "85%", label: "Sellers profitable in 90 days" },
];

const STORIES = [
  {
    quote:
      "The price-history analytics changed how we price. We stopped guessing, matched demand, and tripled our electronics sales in eight months.",
    name: "Rahul Mehta",
    store: "NimbusTech Retail",
    category: "Electronics",
  },
  {
    quote:
      "Fast 48-hour payouts meant we could reinvest in stock immediately. CogniBazaar's reach took our small label national.",
    name: "Sneha Iyer",
    store: "Bloom & Co.",
    category: "Fashion",
  },
  {
    quote:
      "The seller dashboard is the clearest I've used. Live inventory health alone saved us from dozens of stockouts.",
    name: "Arjun Patel",
    store: "KitchenKraft Home",
    category: "Home & Kitchen",
  },
];

const PLAYBOOK = [
  { step: "Optimise listings", desc: "Rich titles, specs and images lift conversion. Our editor scores every listing as you write." },
  { step: "Price with data", desc: "Use price-history insights to stay competitive without leaving margin on the table." },
  { step: "Win the buy box", desc: "Strong ratings, fast dispatch and stock health push you to the top of search." },
  { step: "Scale with ads", desc: "Sponsored placements and Growth-plan credits put your products in front of ready buyers." },
];

export default function SellerGrowPage() {
  return (
    <div>
      <section className="relative overflow-hidden border-b border-border">
        <AuroraBackground />
        <div className="absolute inset-0 -z-10 bg-grid mask-fade-b opacity-40" />
        <div className="container py-16 text-center lg:py-24">
          <Reveal>
            <Badge variant="glass" className="mb-4 py-1.5">
              <Sprout className="size-3.5 text-primary" /> Grow with CogniBazaar
            </Badge>
          </Reveal>
          <Reveal delay={0.05}>
            <h1 className="font-display text-4xl font-extrabold leading-tight tracking-tight sm:text-6xl">
              Built to help you <span className="text-aurora">grow</span>
            </h1>
          </Reveal>
          <Reveal delay={0.1}>
            <p className="mx-auto mt-4 max-w-xl text-lg text-muted-foreground">
              Tools, reach and intelligence that turn small stores into household names. Here's how
              sellers grow faster on CogniBazaar.
            </p>
          </Reveal>
          <Reveal delay={0.15}>
            <dl className="mx-auto mt-12 grid max-w-3xl gap-6 sm:grid-cols-3">
              {METRICS.map((m) => (
                <div key={m.label} className="rounded-2xl border border-border bg-card/40 p-6">
                  <m.icon className="mx-auto size-6 text-primary" />
                  <dt className="mt-3 font-display text-3xl font-extrabold">{m.value}</dt>
                  <dd className="mt-1 text-sm text-muted-foreground">{m.label}</dd>
                </div>
              ))}
            </dl>
          </Reveal>
        </div>
      </section>

      <section className="container py-16">
        <Reveal className="mb-10 text-center">
          <h2 className="font-display text-3xl font-bold sm:text-4xl">Seller success stories</h2>
        </Reveal>
        <div className="grid gap-6 lg:grid-cols-3">
          {STORIES.map((s, i) => (
            <Reveal key={s.name} delay={i * 0.05}>
              <figure className="flex h-full flex-col rounded-3xl border border-border bg-card/40 p-7">
                <Quote className="size-7 text-primary/40" />
                <blockquote className="mt-4 flex-1 text-sm leading-relaxed text-muted-foreground">
                  "{s.quote}"
                </blockquote>
                <figcaption className="mt-6 border-t border-border pt-4">
                  <p className="font-semibold">{s.name}</p>
                  <p className="text-sm text-muted-foreground">
                    {s.store} · {s.category}
                  </p>
                </figcaption>
              </figure>
            </Reveal>
          ))}
        </div>
      </section>

      <section className="container py-10">
        <Reveal className="mb-10 text-center">
          <Badge variant="glass" className="mb-3">The growth playbook</Badge>
          <h2 className="font-display text-3xl font-bold sm:text-4xl">Four moves that work</h2>
        </Reveal>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {PLAYBOOK.map((p, i) => (
            <Reveal key={p.step} delay={i * 0.04}>
              <div className="relative h-full rounded-2xl border border-border bg-card/40 p-6">
                <span className="font-display text-4xl font-extrabold text-primary/15">
                  {i + 1}
                </span>
                <h3 className="mt-2 font-semibold">{p.step}</h3>
                <p className="mt-1.5 text-sm text-muted-foreground">{p.desc}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      <section className="container pb-24 pt-10">
        <Reveal>
          <div className="rounded-3xl border border-border bg-card/40 p-8 text-center">
            <h3 className="font-display text-xl font-bold">Your growth story starts here</h3>
            <p className="mt-2 text-muted-foreground">
              Open your store today — it's free to start.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Button asChild variant="aurora" size="lg">
                <Link href="/login?role=seller&mode=register">
                  Start selling <ArrowRight />
                </Link>
              </Button>
              <Button asChild variant="glass" size="lg">
                <Link href="/seller/pricing">View pricing</Link>
              </Button>
            </div>
          </div>
        </Reveal>
      </section>
    </div>
  );
}
