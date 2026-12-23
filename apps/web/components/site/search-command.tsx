"use client";

import { ProductImage } from "@/components/product/product-image";
import { useTranslations } from "next-intl";

import { getAllProducts } from "@/lib/data/catalog";
import { cn, formatINR } from "@/lib/utils";
import { Loader2, Search, Sparkles } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { API } from "@/lib/api-base";

type Result = {
  id: string;
  title: string;
  brand: string;
  emoji: string;
  /** Lead photo resolved server-side; null when none derived. */
  image: string | null;
  price: number;
  discountPct?: number;
  score?: number;
};

// Offline fallback: lexical filter over the local mock catalog so search still
// returns something useful when the API (semantic search) is unreachable.
function localSearch(q: string): Result[] {
  const needle = q.toLowerCase();
  return getAllProducts()
    .filter((p) => p.title.toLowerCase().includes(needle) || p.brand.toLowerCase().includes(needle))
    .slice(0, 8)
    .map((p) => ({
      id: p.id,
      title: p.title,
      brand: p.brand,
      // The offline catalog carries its own gallery, so a fallback result still
      // shows the real photograph rather than dropping to the emoji tile.
      image: p.images?.[0] ?? null,
      emoji: p.emoji,
      price: p.price,
      discountPct: p.mrp > p.price ? Math.round(((p.mrp - p.price) / p.mrp) * 100) : 0,
    }));
}

export function SearchCommand() {
  const t = useTranslations();
  const router = useRouter();
  const [q, setQ] = useState("");
  const [results, setResults] = useState<Result[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [semantic, setSemantic] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);

  // Ctrl/Cmd+K focuses the search box.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Close the dropdown on outside click.
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener("mousedown", onClick);
    return () => window.removeEventListener("mousedown", onClick);
  }, []);

  // Debounced query → AI semantic search, with graceful local fallback.
  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) {
      setResults([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    const ac = new AbortController();
    const t = setTimeout(async () => {
      try {
        const res = await fetch(
          `${API}/api/ai/semantic-search?q=${encodeURIComponent(term)}&limit=8`,
          { signal: ac.signal },
        );
        if (!res.ok) throw new Error(`API ${res.status}`);
        const data = (await res.json()) as { items?: Result[] };
        if (data.items && data.items.length > 0) {
          setResults(data.items);
          setSemantic(true);
        } else {
          setResults(localSearch(term));
          setSemantic(false);
        }
      } catch {
        setResults(localSearch(term)); // offline → mock data
        setSemantic(false);
      } finally {
        setLoading(false);
      }
    }, 220);
    return () => {
      ac.abort();
      clearTimeout(t);
    };
  }, [q]);

  function go(id: string) {
    setOpen(false);
    setQ("");
    router.push(`/product/${id}`);
  }

  return (
    <div ref={boxRef} className="relative ml-2 hidden flex-1 md:block">
      <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
      <input
        ref={inputRef}
        type="search"
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && results[0]) go(results[0].id);
          if (e.key === "Escape") setOpen(false);
        }}
        placeholder={t("search.placeholder")}
        className="h-11 w-full rounded-xl border border-input bg-secondary/60 pl-10 pr-16 text-sm outline-none transition focus:border-primary focus:bg-background focus:ring-2 focus:ring-ring/40"
      />
      <kbd className="absolute right-3 top-1/2 hidden -translate-y-1/2 rounded border border-border bg-background px-1.5 py-0.5 text-[10px] text-muted-foreground lg:block">
        Ctrl K
      </kbd>

      {open && q.trim().length >= 2 && (
        <div className="glass-strong absolute left-0 right-0 top-full z-50 mt-2 overflow-hidden rounded-2xl border border-border shadow-2xl">
          <div className="flex items-center justify-between border-b border-border/60 px-3 py-2 text-[11px] text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              {semantic ? (
                <>
                  <Sparkles className="size-3 text-primary" /> AI semantic results
                </>
              ) : (
                "Results"
              )}
            </span>
            {loading && <Loader2 className="size-3.5 animate-spin" />}
          </div>
          {results.length === 0 ? (
            <p className="px-3 py-6 text-center text-sm text-muted-foreground">
              {loading ? "Searching…" : "No matches yet — try another term."}
            </p>
          ) : (
            <ul
              data-lenis-prevent
              className="max-h-[22rem] overflow-y-auto overscroll-contain p-1.5"
            >
              {results.map((r) => (
                <li key={r.id}>
                  <Link
                    href={`/product/${r.id}`}
                    onClick={() => {
                      setOpen(false);
                      setQ("");
                    }}
                    className={cn(
                      "flex items-center gap-3 rounded-xl px-2.5 py-2 transition-colors hover:bg-secondary",
                    )}
                  >
                    <span className="relative size-10 shrink-0 overflow-hidden rounded-lg bg-secondary">
                      <ProductImage
                        src={r.image ?? undefined}
                        alt={r.title}
                        emoji={r.emoji}
                        gradient="bg-secondary"
                        emojiClass="text-xl"
                        sizes="40px"
                      />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold">{r.title}</span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {r.brand}
                      </span>
                    </span>
                    <span className="shrink-0 text-right">
                      <span className="block text-sm font-bold">{formatINR(r.price)}</span>
                      {r.discountPct ? (
                        <span className="block text-[11px] text-success">{r.discountPct}% off</span>
                      ) : null}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
