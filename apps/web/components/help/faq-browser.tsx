"use client";

import { Check, ChevronDown, Search, ThumbsDown, ThumbsUp, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { type Faq, type FaqCategory, findFaq, searchFaqs } from "@/lib/data/faqs";
import { cn } from "@/lib/utils";

/**
 * The interactive layer over the help centre.
 *
 * The answers themselves are rendered by the server component that hosts this,
 * so search engines and no-JS visitors get the full text. This adds the
 * category rail, the search box and the deep links that were missing.
 */

/** Was-this-helpful votes, kept locally so one person cannot stuff the count. */
const VOTE_KEY = "cb_faq_votes";

function FaqItem({
  faq,
  open,
  onToggle,
}: {
  faq: Faq;
  open: boolean;
  onToggle: () => void;
}) {
  const [vote, setVote] = useState<"up" | "down" | null>(null);

  useEffect(() => {
    try {
      const votes = JSON.parse(localStorage.getItem(VOTE_KEY) ?? "{}") as Record<string, "up" | "down">;
      setVote(votes[faq.id] ?? null);
    } catch {
      /* storage blocked — voting just won't persist */
    }
  }, [faq.id]);

  function castVote(next: "up" | "down") {
    setVote(next);
    try {
      const votes = JSON.parse(localStorage.getItem(VOTE_KEY) ?? "{}") as Record<string, string>;
      localStorage.setItem(VOTE_KEY, JSON.stringify({ ...votes, [faq.id]: next }));
    } catch {
      /* non-fatal */
    }
  }

  const related = (faq.related ?? []).map(findFaq).filter(Boolean);

  return (
    <div id={faq.id} className="scroll-mt-24 border-b border-border last:border-0">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="flex w-full items-start justify-between gap-4 py-4 text-left"
      >
        <span className="font-medium">{faq.q}</span>
        <ChevronDown
          className={cn("mt-0.5 size-4 shrink-0 text-muted-foreground transition-transform", open && "rotate-180")}
        />
      </button>

      {open && (
        <div className="pb-5">
          <p className="text-muted-foreground">{faq.a}</p>

          {related.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-2">
              {related.map((r) => (
                <Link
                  key={r?.id}
                  href={`#${r?.id}`}
                  className="rounded-full border border-border px-3 py-1 text-xs text-muted-foreground transition-colors hover:text-foreground"
                >
                  {r?.q}
                </Link>
              ))}
            </div>
          )}

          <div className="mt-4 flex flex-wrap items-center gap-2 text-sm">
            {vote ? (
              <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                <Check className="size-4 text-emerald-500" />
                {vote === "up"
                  ? "Thanks — glad that helped."
                  : "Thanks. Try the contact form and we'll answer properly."}
              </span>
            ) : (
              <>
                <span className="text-muted-foreground">Did this answer it?</span>
                <button
                  type="button"
                  onClick={() => castVote("up")}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 transition-colors hover:bg-secondary"
                >
                  <ThumbsUp className="size-3.5" /> Yes
                </button>
                <button
                  type="button"
                  onClick={() => castVote("down")}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 transition-colors hover:bg-secondary"
                >
                  <ThumbsDown className="size-3.5" /> No
                </button>
              </>
            )}
            {vote === "down" && (
              <Link href="/help/contact" className="underline hover:text-foreground">
                Contact support
              </Link>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export function FaqBrowser({ categories }: { categories: FaqCategory[] }) {
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(categories[0]?.slug ?? "");
  const [openIds, setOpenIds] = useState<Set<string>>(new Set());

  const results = useMemo(() => searchFaqs(query), [query]);
  const searching = query.trim().length >= 2;

  // A link like /help/faqs#refund-timing should land on that answer already
  // open, not on a collapsed row the visitor has to find and click.
  useEffect(() => {
    const id = window.location.hash.slice(1);
    if (!id) return;
    const faq = findFaq(id);
    if (!faq) return;
    setActive(faq.categorySlug);
    setOpenIds(new Set([id]));
    // Deferred a frame so the section is rendered before we scroll to it.
    requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ block: "center" }));
  }, []);

  const toggle = (id: string) =>
    setOpenIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const current = categories.find((c) => c.slug === active) ?? categories[0];

  return (
    <div className="grid gap-8 lg:grid-cols-[240px_1fr]">
      {/* The side panel that was missing entirely. Sticky on desktop, a
          horizontal scroller on phones rather than a wall of links. */}
      <nav aria-label="Help topics" className="lg:sticky lg:top-24 lg:self-start">
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-2 lg:mx-0 lg:flex-col lg:overflow-visible lg:px-0 lg:pb-0">
          {categories.map((c) => (
            <button
              key={c.slug}
              type="button"
              onClick={() => {
                setActive(c.slug);
                setQuery("");
              }}
              className={cn(
                "shrink-0 rounded-xl px-3 py-2 text-left text-sm transition-colors lg:w-full",
                active === c.slug && !searching
                  ? "bg-primary/15 font-semibold text-primary"
                  : "text-muted-foreground hover:bg-secondary hover:text-foreground",
              )}
            >
              <span className="block">{c.title}</span>
              <span className="hidden text-xs text-muted-foreground lg:block">{c.items.length} answers</span>
            </button>
          ))}
        </div>

        <div className="mt-4 hidden rounded-2xl border border-border bg-card/40 p-4 lg:block">
          <p className="text-sm font-medium">Still stuck?</p>
          <p className="mt-1 text-sm text-muted-foreground">
            A person will read it and reply.
          </p>
          <Link
            href="/help/contact"
            className="mt-3 inline-block rounded-lg bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground"
          >
            Contact support
          </Link>
        </div>
      </nav>

      <div className="min-w-0">
        <div className="relative mb-5">
          <Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search every answer…"
            aria-label="Search the help centre"
            className="w-full rounded-2xl border border-border bg-card/40 py-3 pl-11 pr-11 text-sm"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="Clear search"
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1 text-muted-foreground hover:text-foreground"
            >
              <X className="size-4" />
            </button>
          )}
        </div>

        {searching ? (
          <section>
            <h2 className="mb-2 font-display text-lg font-bold">
              {results.length} {results.length === 1 ? "answer" : "answers"} for “{query}”
            </h2>
            {results.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border p-8 text-center">
                <p className="text-muted-foreground">
                  Nothing matched. {""}
                  <Link href="/help/contact" className="underline hover:text-foreground">
                    Ask us directly
                  </Link>{" "}
                  and we'll answer — and add it here.
                </p>
              </div>
            ) : (
              <div className="rounded-2xl border border-border bg-card/40 px-5">
                {results.map((f) => (
                  <div key={f.id}>
                    <p className="pt-4 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      {f.category}
                    </p>
                    <FaqItem faq={f} open={openIds.has(f.id)} onToggle={() => toggle(f.id)} />
                  </div>
                ))}
              </div>
            )}
          </section>
        ) : (
          current && (
            <section>
              <h2 className="font-display text-2xl font-bold">{current.title}</h2>
              <p className="mt-1 text-muted-foreground">{current.blurb}</p>
              <div className="mt-4 rounded-2xl border border-border bg-card/40 px-5">
                {current.items.map((f) => (
                  <FaqItem key={f.id} faq={f} open={openIds.has(f.id)} onToggle={() => toggle(f.id)} />
                ))}
              </div>
            </section>
          )
        )}

        <div className="mt-6 rounded-2xl border border-border bg-card/40 p-5 lg:hidden">
          <p className="font-medium">Still stuck?</p>
          <Link href="/help/contact" className="mt-2 inline-block text-primary underline">
            Contact support
          </Link>
        </div>
      </div>
    </div>
  );
}
