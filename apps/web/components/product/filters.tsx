"use client";

import { Button } from "@/components/ui/button";
import {
  DISCOUNT_THRESHOLDS,
  FILTER_KEYS,
  type Facet,
  type Facets,
  RATING_THRESHOLDS,
} from "@/lib/data/catalog-query";
import { NAMED_COLORS } from "@/lib/data/category-attributes";
import { cn, formatINR } from "@/lib/utils";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

/**
 * Faceted catalogue filters.
 *
 * All state lives in the URL, so a filtered view is shareable, survives a
 * refresh and works with browser back — none of which is true of component
 * state. Counts come from the server pass over the same product list the grid
 * renders, so an option that would return nothing is visibly empty rather than
 * a dead end the shopper only discovers by clicking it.
 */
export function Filters({
  facets,
  basePath,
  onNavigate,
}: {
  facets: Facets;
  basePath: string;
  /** Called after a filter changes — lets the mobile sheet close itself. */
  onNavigate?: () => void;
}) {
  const router = useRouter();
  const sp = useSearchParams();
  const [minP, setMinP] = useState(sp.get("min") ?? "");
  const [maxP, setMaxP] = useState(sp.get("max") ?? "");

  // Keep the price inputs honest when the URL changes from elsewhere (back
  // button, "clear all", a link) rather than stranding stale numbers in them.
  useEffect(() => {
    setMinP(sp.get("min") ?? "");
    setMaxP(sp.get("max") ?? "");
  }, [sp]);

  const push = useCallback(
    (next: URLSearchParams) => {
      const qs = next.toString();
      router.push(qs ? `${basePath}?${qs}` : basePath, { scroll: false });
      onNavigate?.();
    },
    [router, basePath, onNavigate],
  );

  const setParam = (key: string, value?: string) => {
    const next = new URLSearchParams(sp.toString());
    if (value) next.set(key, value);
    else next.delete(key);
    push(next);
  };

  const selected = (key: string) => new Set((sp.get(key) ?? "").split(",").filter(Boolean));

  const toggle = (key: string, value: string) => {
    const next = new URLSearchParams(sp.toString());
    const set = selected(key);
    if (set.has(value)) set.delete(value);
    else set.add(value);
    if (set.size) next.set(key, [...set].join(","));
    else next.delete(key);
    push(next);
  };

  const applyPrice = () => {
    const next = new URLSearchParams(sp.toString());
    if (minP) next.set("min", minP);
    else next.delete("min");
    if (maxP) next.set("max", maxP);
    else next.delete("max");
    push(next);
  };

  const activeCount = FILTER_KEYS.filter((k) => sp.get(k)).length;

  return (
    <aside className="space-y-5 text-sm">
      <div className="flex items-center justify-between">
        <h2 className="font-display text-base font-bold">
          Filters
          {activeCount > 0 ? (
            <span className="ml-2 rounded-full bg-primary/15 px-2 py-0.5 text-xs font-semibold text-primary">
              {activeCount}
            </span>
          ) : null}
        </h2>
        {activeCount > 0 && (
          <button
            type="button"
            className="text-xs font-medium text-primary hover:underline"
            onClick={() => {
              // Drop only the filter keys; sort and any future params survive.
              const next = new URLSearchParams(sp.toString());
              for (const k of FILTER_KEYS) next.delete(k);
              push(next);
            }}
          >
            Clear all
          </button>
        )}
      </div>

      <Section title="Price" defaultOpen>
        <div className="flex items-center gap-2">
          <input
            type="number"
            inputMode="numeric"
            placeholder={facets.priceMin ? String(facets.priceMin) : "Min"}
            value={minP}
            onChange={(e) => setMinP(e.target.value)}
            aria-label="Minimum price"
            className="h-9 w-full rounded-lg border border-input bg-secondary/50 px-2 outline-none focus:border-primary"
          />
          <span className="text-muted-foreground">–</span>
          <input
            type="number"
            inputMode="numeric"
            placeholder={facets.priceMax ? String(facets.priceMax) : "Max"}
            value={maxP}
            onChange={(e) => setMaxP(e.target.value)}
            aria-label="Maximum price"
            className="h-9 w-full rounded-lg border border-input bg-secondary/50 px-2 outline-none focus:border-primary"
          />
        </div>
        <p className="mt-1.5 text-xs text-muted-foreground">
          {formatINR(facets.priceMin)} – {formatINR(facets.priceMax)} in this list
        </p>
        <Button size="sm" variant="secondary" className="mt-2 w-full" onClick={applyPrice}>
          Apply
        </Button>
      </Section>

      <CheckboxFacet
        title="Brand"
        options={facets.brands}
        selected={selected("brand")}
        onToggle={(v) => toggle("brand", v)}
      />

      {facets.subcategories.length > 1 ? (
        <CheckboxFacet
          title="Type"
          options={facets.subcategories}
          selected={selected("sub")}
          onToggle={(v) => toggle("sub", v)}
        />
      ) : null}

      {facets.colors.length > 0 ? (
        <Section title="Colour" defaultOpen>
          <div className="flex flex-wrap gap-2">
            {facets.colors.map((c) => {
              const active = selected("color").has(c.value);
              const swatch = NAMED_COLORS[c.value.toLowerCase()];
              return (
                <button
                  key={c.value}
                  type="button"
                  onClick={() => toggle("color", c.value)}
                  aria-pressed={active}
                  title={`${c.value} (${c.count})`}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs transition",
                    active
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-border hover:border-primary/40",
                  )}
                >
                  <span
                    className="size-3 rounded-full border border-black/10 dark:border-white/20"
                    style={{ backgroundColor: swatch ?? "transparent" }}
                    aria-hidden
                  />
                  {c.value}
                  <span className="text-muted-foreground">{c.count}</span>
                </button>
              );
            })}
          </div>
        </Section>
      ) : null}

      {facets.sizes.length > 0 ? (
        <Section title="Size" defaultOpen>
          <div className="flex flex-wrap gap-2">
            {facets.sizes.map((s) => {
              const active = selected("size").has(s.value);
              return (
                <button
                  key={s.value}
                  type="button"
                  onClick={() => toggle("size", s.value)}
                  aria-pressed={active}
                  disabled={s.count === 0}
                  className={cn(
                    "min-w-11 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition disabled:opacity-40",
                    active
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-border hover:border-primary/40",
                  )}
                >
                  {s.value}
                </button>
              );
            })}
          </div>
        </Section>
      ) : null}

      <Section title="Customer rating" defaultOpen>
        <div className="space-y-1">
          {RATING_THRESHOLDS.map((r) => (
            <ThresholdRow
              key={r}
              label={`${r}★ & above`}
              count={facets.ratings[r] ?? 0}
              active={sp.get("rating") === String(r)}
              onClick={() =>
                setParam("rating", sp.get("rating") === String(r) ? undefined : String(r))
              }
            />
          ))}
        </div>
      </Section>

      <Section title="Discount">
        <div className="space-y-1">
          {DISCOUNT_THRESHOLDS.map((d) => (
            <ThresholdRow
              key={d}
              label={`${d}% or more`}
              count={facets.discounts[d] ?? 0}
              active={sp.get("discount") === String(d)}
              onClick={() =>
                setParam("discount", sp.get("discount") === String(d) ? undefined : String(d))
              }
            />
          ))}
        </div>
      </Section>

      {facets.sellers.length > 1 ? (
        <CheckboxFacet
          title="Seller"
          options={facets.sellers}
          selected={selected("seller")}
          onToggle={(v) => toggle("seller", v)}
        />
      ) : null}

      <Section title="Availability" defaultOpen>
        <label className="flex cursor-pointer items-center gap-2 py-1">
          <input
            type="checkbox"
            checked={sp.get("stock") === "1"}
            onChange={(e) => setParam("stock", e.target.checked ? "1" : undefined)}
            className="size-4 accent-[hsl(var(--primary))]"
          />
          <span className="flex-1">In stock only</span>
          <span className="text-xs text-muted-foreground">{facets.inStock}</span>
        </label>
        <label className="flex cursor-pointer items-center gap-2 py-1">
          <input
            type="checkbox"
            checked={sp.get("assured") === "1"}
            onChange={(e) => setParam("assured", e.target.checked ? "1" : undefined)}
            className="size-4 accent-[hsl(var(--primary))]"
          />
          <span className="flex-1">CogniBazaar Assured</span>
          <span className="text-xs text-muted-foreground">{facets.assured}</span>
        </label>
      </Section>
    </aside>
  );
}

function CheckboxFacet({
  title,
  options,
  selected,
  onToggle,
}: {
  title: string;
  options: Facet[];
  selected: Set<string>;
  onToggle: (value: string) => void;
}) {
  const [showAll, setShowAll] = useState(false);
  if (options.length === 0) return null;
  // Long lists are truncated, but never below a selected option — hiding a
  // filter that is currently narrowing the results is deeply confusing.
  const visible = showAll ? options : options.filter((o, i) => i < 8 || selected.has(o.value));

  return (
    <Section title={title} defaultOpen>
      <div data-lenis-prevent className="max-h-60 space-y-0.5 overflow-y-auto overscroll-contain pr-1">
        {visible.map((o) => (
          <label
            key={o.value}
            className="flex cursor-pointer items-center gap-2 rounded-md px-1 py-1 hover:bg-secondary"
          >
            <input
              type="checkbox"
              checked={selected.has(o.value)}
              onChange={() => onToggle(o.value)}
              className="size-4 shrink-0 accent-[hsl(var(--primary))]"
            />
            <span className="flex-1 truncate">{o.value}</span>
            <span className="shrink-0 text-xs text-muted-foreground">{o.count}</span>
          </label>
        ))}
      </div>
      {options.length > 8 ? (
        <button
          type="button"
          onClick={() => setShowAll((s) => !s)}
          className="mt-1.5 text-xs font-medium text-primary hover:underline"
        >
          {showAll ? "Show less" : `Show all ${options.length}`}
        </button>
      ) : null}
    </Section>
  );
}

function ThresholdRow({
  label,
  count,
  active,
  onClick,
}: {
  label: string;
  count: number;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left hover:bg-secondary",
        active && "bg-primary/10 text-primary",
      )}
    >
      <span className="flex-1">{label}</span>
      <span className="text-xs text-muted-foreground">{count}</span>
    </button>
  );
}

function Section({
  title,
  children,
  defaultOpen = false,
}: {
  title: string;
  children: React.ReactNode;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border-t border-border pt-4">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="mb-2 flex w-full items-center justify-between font-semibold"
      >
        {title}
        <span className="text-xs text-muted-foreground">{open ? "−" : "+"}</span>
      </button>
      {open ? children : null}
    </div>
  );
}
