import { ChevronDown, PackageCheck, RotateCcw, Truck, Wallet } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Reveal } from "@/components/landing/reveal";
import { Badge } from "@/components/ui/badge";

export const metadata: Metadata = {
  title: "Returns & Refunds — CogniBazaar Help",
  description: "How returns, replacements and refunds work on CogniBazaar — windows, timelines and the step-by-step process.",
};

const STEPS = [
  { icon: RotateCcw, title: "Request a return", desc: "Go to My Orders, pick the item, choose Return or Replace and tell us why." },
  { icon: Truck, title: "Free pickup", desc: "We schedule a courier to collect the item from your address at no cost." },
  { icon: PackageCheck, title: "Quality check", desc: "Once received, the item passes a quick quality check at our hub." },
  { icon: Wallet, title: "Get refunded", desc: "Refund is issued to your original payment method within 5–7 business days." },
];

const WINDOWS: [string, string][] = [
  ["Electronics & Appliances", "7-day replacement (defective/damaged)"],
  ["Fashion & Footwear", "7-day easy return (size/fit/quality)"],
  ["Home, Kitchen & Decor", "7-day return"],
  ["Books, Toys & Sports", "7-day return"],
  ["Beauty & Health", "Returnable only if unopened & sealed"],
  ["Grocery & Perishables", "Non-returnable (refund for quality issues)"],
];

const FAQ = [
  { q: "How do I start a return?", a: "Open My Account → My Orders, select the product, and choose Return or Replace. Pick a reason and a pickup slot — that's it." },
  { q: "When will I get my refund?", a: "Refunds are initiated after the returned item passes a quality check and reach your original payment method within 5–7 business days. UPI and wallet refunds are often faster." },
  { q: "Is return pickup free?", a: "Yes. Standard return pickup is free across serviceable pin codes. If pickup isn't available in your area, we'll guide you through self-ship with reimbursement." },
  { q: "What if I received a damaged or wrong item?", a: "You're fully covered. Report it within 48 hours of delivery for a free replacement or full refund, including for items normally marked non-returnable." },
  { q: "Can I exchange for a different size or colour?", a: "Yes, where the seller offers variants. Choose Replace instead of Return and select the variant you want — subject to availability." },
];

export default function ReturnsPage() {
  return (
    <div className="container max-w-4xl py-12">
      <Reveal>
        <Badge variant="glass" className="mb-3">
          <RotateCcw className="size-3.5 text-primary" /> Easy returns
        </Badge>
        <h1 className="font-display text-4xl font-bold">Returns &amp; refunds</h1>
        <p className="mt-2 max-w-2xl text-muted-foreground">
          Changed your mind or something not right? Most items come with hassle-free 7-day returns,
          free pickup, and fast refunds. Here's exactly how it works.
        </p>
      </Reveal>

      <section className="mt-10">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((s, i) => (
            <Reveal key={s.title} delay={i * 0.05}>
              <div className="relative h-full rounded-2xl border border-border bg-card/40 p-6">
                <span className="absolute right-5 top-5 font-display text-4xl font-extrabold text-primary/10">
                  {i + 1}
                </span>
                <span className="grid size-11 place-items-center rounded-xl bg-primary/15 text-primary [&_svg]:size-5">
                  <s.icon />
                </span>
                <h3 className="mt-4 font-semibold">{s.title}</h3>
                <p className="mt-1.5 text-sm text-muted-foreground">{s.desc}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      <section className="mt-14">
        <h2 className="mb-4 font-display text-2xl font-bold">Return windows by category</h2>
        <div className="overflow-hidden rounded-2xl border border-border">
          <table className="w-full text-sm">
            <thead className="bg-secondary/40 text-left">
              <tr>
                <th className="px-4 py-3 font-semibold">Category</th>
                <th className="px-4 py-3 font-semibold">Policy</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {WINDOWS.map(([cat, policy]) => (
                <tr key={cat}>
                  <td className="px-4 py-3 font-medium">{cat}</td>
                  <td className="px-4 py-3 text-muted-foreground">{policy}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-xs text-muted-foreground">
          The exact return window for each product is shown on its product page before you buy.
        </p>
      </section>

      <section className="mt-14">
        <h2 className="mb-4 font-display text-2xl font-bold">Common questions</h2>
        <div className="space-y-2">
          {FAQ.map((item) => (
            <details
              key={item.q}
              className="group rounded-xl border border-border bg-card/40 [&[open]]:border-primary/40"
            >
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 p-4 font-medium marker:hidden">
                {item.q}
                <ChevronDown className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" />
              </summary>
              <p className="px-4 pb-4 text-sm leading-relaxed text-muted-foreground">{item.a}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="mt-12 rounded-3xl border border-border bg-card/40 p-7 text-center">
        <h3 className="font-display text-xl font-bold">Ready to return an item?</h3>
        <p className="mt-2 text-muted-foreground">
          Head to your orders to start a return or track a refund.
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-3 text-sm">
          <Link
            href="/account/orders"
            className="rounded-xl bg-primary px-5 py-2.5 font-semibold text-primary-foreground transition hover:opacity-90"
          >
            Go to My Orders
          </Link>
          <Link
            href="/help/contact"
            className="rounded-xl border border-border bg-secondary/40 px-5 py-2.5 font-semibold transition hover:border-primary/40"
          >
            Contact support
          </Link>
        </div>
      </section>
    </div>
  );
}
