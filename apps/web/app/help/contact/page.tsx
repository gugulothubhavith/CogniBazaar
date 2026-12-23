"use client";

import { Reveal } from "@/components/landing/reveal";
import { Select } from "@/components/ui/select";
import { ComplaintDialog } from "@/components/support/complaint-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { CompanyProfile } from "@/lib/data/company";
import { useCompany } from "@/lib/data/use-company";
import { Clock, Mail, MessageCircle, Phone, Send, ShieldAlert } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

/**
 * Contact channels. Email and phone come from the admin-editable company
 * identity registry, so support details are corrected in one place rather than
 * being hardcoded here, in the footer and on every legal page.
 */
function channelsFor(contacts: CompanyProfile["contacts"]) {
  return [
    {
      icon: MessageCircle,
      title: "Live chat",
      desc: "Fastest way to reach us",
      value: "Available 24×7",
    },
    contacts.supportEmail && {
      icon: Mail,
      title: "Email",
      desc: "We reply within 24 hours",
      value: contacts.supportEmail,
    },
    contacts.customerCarePhone && {
      icon: Phone,
      title: "Phone",
      desc: contacts.customerCareHours || "Customer care",
      value: contacts.customerCarePhone,
    },
  ].filter(Boolean) as {
    icon: typeof Mail;
    title: string;
    desc: string;
    value: string;
  }[];
}

const TOPICS = [
  "Order issue",
  "Returns & refund",
  "Payment",
  "Seller support",
  "Account",
  "Something else",
];

export default function ContactPage() {
  const [sent, setSent] = useState(false);
  const [topic, setTopic] = useState(TOPICS[0]);
  const { contacts } = useCompany();
  const channels = channelsFor(contacts);

  return (
    <div className="container max-w-5xl py-12">
      <Reveal>
        <Badge variant="glass" className="mb-3">
          <MessageCircle className="size-3.5 text-primary" /> We're here to help
        </Badge>
        <h1 className="font-display text-4xl font-bold">Contact us</h1>
        <p className="mt-2 max-w-xl text-muted-foreground">
          Have a question or need a hand? Pick a channel below or send us a message — our team
          typically responds within a few hours.
        </p>
      </Reveal>

      {/* Complaints about the platform itself had nowhere to go. Every existing
          entry point attached to a seller or an order, so "your checkout is
          broken" could only be filed as a complaint against a merchant who had
          nothing to do with it — and who could neither fix nor close it. */}
      <Reveal delay={0.05}>
        <div className="mt-8 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card/40 p-5">
          <div className="min-w-0">
            <p className="font-semibold">Something wrong with CogniBazaar itself?</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Checkout, search, your account — anything that is our software rather than a seller.
              This goes straight to our team and you can follow it in your account.
            </p>
          </div>
          <ComplaintDialog
            scope="platform"
            trigger={
              <Button variant="secondary">
                <ShieldAlert className="size-4" /> Raise with CogniBazaar
              </Button>
            }
          />
        </div>
      </Reveal>

      <div className="mt-10 grid gap-4 sm:grid-cols-3">
        {channels.map((c, i) => (
          <Reveal key={c.title} delay={i * 0.05}>
            <div className="h-full rounded-2xl border border-border bg-card/40 p-6">
              <span className="grid size-11 place-items-center rounded-xl bg-primary/15 text-primary [&_svg]:size-5">
                <c.icon />
              </span>
              <h3 className="mt-4 font-semibold">{c.title}</h3>
              <p className="text-sm text-muted-foreground">{c.desc}</p>
              <p className="mt-2 text-sm font-medium text-primary">{c.value}</p>
            </div>
          </Reveal>
        ))}
      </div>

      <div className="mt-12 grid gap-10 lg:grid-cols-[1.2fr_1fr]">
        <Reveal>
          <div className="rounded-3xl border border-border bg-card/40 p-7">
            <h2 className="font-display text-2xl font-bold">Send us a message</h2>
            {sent ? (
              <div className="mt-6 rounded-2xl border border-success/40 bg-success/10 p-6 text-center">
                <Send className="mx-auto size-6 text-success" />
                <p className="mt-3 font-semibold">Thanks — your message is on its way!</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Our team will get back to you within 24 hours.
                </p>
                <Button variant="glass" className="mt-5" onClick={() => setSent(false)}>
                  Send another
                </Button>
              </div>
            ) : (
              <form
                className="mt-6 space-y-4"
                onSubmit={(e) => {
                  e.preventDefault();
                  setSent(true);
                }}
              >
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="block text-sm">
                    <span className="mb-1.5 block font-medium">Name</span>
                    <input
                      required
                      className="h-11 w-full rounded-xl border border-input bg-secondary/60 px-4 outline-none focus:border-primary focus:ring-2 focus:ring-ring/40"
                      placeholder="Your name"
                    />
                  </label>
                  <label className="block text-sm">
                    <span className="mb-1.5 block font-medium">Email</span>
                    <input
                      required
                      type="email"
                      className="h-11 w-full rounded-xl border border-input bg-secondary/60 px-4 outline-none focus:border-primary focus:ring-2 focus:ring-ring/40"
                      placeholder="you@example.com"
                    />
                  </label>
                </div>
                {/* Not a <label>: it wraps a listbox widget, not a single form
                    control, and label activation would re-open the popup on select. */}
                <div className="block text-sm">
                  <span className="mb-1.5 block font-medium">Topic</span>
                  <Select
                    ariaLabel="Topic"
                    value={topic}
                    onChange={setTopic}
                    options={TOPICS.map((t) => ({ value: t, label: t }))}
                  />
                </div>
                <label className="block text-sm">
                  <span className="mb-1.5 block font-medium">Message</span>
                  <textarea
                    required
                    rows={5}
                    className="w-full rounded-xl border border-input bg-secondary/60 px-4 py-3 outline-none focus:border-primary focus:ring-2 focus:ring-ring/40"
                    placeholder="How can we help?"
                  />
                </label>
                <Button type="submit" variant="aurora" className="w-full">
                  Send message <Send />
                </Button>
              </form>
            )}
          </div>
        </Reveal>

        <Reveal delay={0.05}>
          <div className="space-y-5">
            <div className="rounded-2xl border border-border bg-card/40 p-6">
              <Clock className="size-5 text-primary" />
              <h3 className="mt-3 font-semibold">Support hours</h3>
              <ul className="mt-2 space-y-1 text-sm text-muted-foreground">
                <li>Live chat — 24×7</li>
                <li>Phone — Mon–Sat, 9am–9pm IST</li>
                <li>Email — replies within 24 hours</li>
              </ul>
            </div>
            <div className="rounded-2xl border border-border bg-card/40 p-6">
              <h3 className="font-semibold">Looking for quick answers?</h3>
              <p className="mt-1.5 text-sm text-muted-foreground">
                Many questions are answered instantly in our help centre.
              </p>
              <div className="mt-4 flex flex-wrap gap-2 text-sm">
                <Link
                  href="/help/faqs"
                  className="rounded-lg border border-border bg-secondary/40 px-3 py-1.5 hover:border-primary/40"
                >
                  Browse FAQs
                </Link>
                <Link
                  href="/help/returns"
                  className="rounded-lg border border-border bg-secondary/40 px-3 py-1.5 hover:border-primary/40"
                >
                  Returns & refunds
                </Link>
                <Link
                  href="/account/orders"
                  className="rounded-lg border border-border bg-secondary/40 px-3 py-1.5 hover:border-primary/40"
                >
                  Track an order
                </Link>
              </div>
            </div>
            <div className="rounded-2xl border border-border bg-card/40 p-6">
              <h3 className="font-semibold">Not resolved?</h3>
              <p className="mt-1.5 text-sm text-muted-foreground">
                Complaints are acknowledged within 48 hours and resolved within one month. If
                support couldn&rsquo;t resolve your issue, escalate to our Grievance Officer.
              </p>
              <Link
                href="/legal/grievance"
                className="mt-4 inline-block rounded-lg border border-border bg-secondary/40 px-3 py-1.5 text-sm hover:border-primary/40"
              >
                Grievance Redressal
              </Link>
            </div>
          </div>
        </Reveal>
      </div>
    </div>
  );
}
