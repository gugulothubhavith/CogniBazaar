import type { Metadata } from "next";
import { FaqBrowser } from "@/components/help/faq-browser";
import { ALL_FAQS, FAQ_CATEGORIES } from "@/lib/data/faqs";
import { jsonLd } from "@/lib/json-ld";

export const metadata: Metadata = {
  title: "Help centre — frequently asked questions",
  description:
    "Answers on ordering, payments, delivery, returns, warranty, account security, privacy, selling, complaints and rewards.",
};

/**
 * Help centre.
 *
 * Server-rendered so every answer is in the HTML: these are the pages people
 * reach from a search engine, and a client-only accordion would leave the
 * content invisible to crawlers and to anyone whose JavaScript has not loaded.
 * The browsing behaviour on top of it is a client component.
 */
export default function FaqsPage() {
  return (
    <div className="container py-10">
      <header className="mb-8 max-w-2xl">
        <h1 className="font-display text-4xl font-bold tracking-tight">Help centre</h1>
        <p className="mt-2 text-muted-foreground">
          {ALL_FAQS.length} answers across {FAQ_CATEGORIES.length} topics. Search, or pick a topic
          from the list.
        </p>
      </header>

      <FaqBrowser categories={FAQ_CATEGORIES} />

      {/* Structured data so these answers can surface directly in search
          results — the whole point of a help centre being crawlable. */}
      <script
        type="application/ld+json"
        // biome-ignore lint/security/noDangerouslySetInnerHtml: JSON-LD, escaped by jsonLd()
        dangerouslySetInnerHTML={{
          __html: jsonLd({
            "@context": "https://schema.org",
            "@type": "FAQPage",
            mainEntity: ALL_FAQS.map((f) => ({
              "@type": "Question",
              name: f.q,
              acceptedAnswer: { "@type": "Answer", text: f.a },
            })),
          }),
        }}
      />
    </div>
  );
}
