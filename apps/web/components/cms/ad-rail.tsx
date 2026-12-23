"use client";

import Link from "next/link";
import { type CmsAd, useLiveAds } from "@/lib/data/use-cms";
import { safeHref } from "@/lib/url";
import { cn } from "@/lib/utils";

/**
 * Admin-managed advertisement rail.
 *
 * The admin `/ads` page has always been able to create, order and toggle ads
 * across an 8-column grid, but nothing on the storefront ever read them —
 * `useLiveAds()` existed with no caller, so every ad the operator published
 * went nowhere. This is the missing consumer.
 *
 * `column` (1–8) is the admin's own layout model: it is the tile's width in
 * eighths, so a column-8 ad spans the full row and two column-4 ads sit side by
 * side. Below `lg` the grid collapses to one or two columns, since an eighth of
 * a phone screen is not a usable tile.
 */

/** Clamp the admin's column value into the 1–8 grid and map it to a span class. */
const SPAN: Record<number, string> = {
  1: "lg:col-span-1",
  2: "lg:col-span-2",
  3: "lg:col-span-3",
  4: "lg:col-span-4",
  5: "lg:col-span-5",
  6: "lg:col-span-6",
  7: "lg:col-span-7",
  8: "lg:col-span-8",
};

function spanClass(column: number): string {
  const n = Number.isFinite(column) ? Math.min(8, Math.max(1, Math.round(column))) : 4;
  return SPAN[n] ?? "lg:col-span-4";
}

function AdTile({ ad }: { ad: CmsAd }) {
  const wide = ad.column >= 4;

  const inner = (
    <div
      className={`group relative flex h-full min-h-[9rem] flex-col justify-between overflow-hidden rounded-3xl border border-border transition-transform hover:-translate-y-0.5 ${
        ad.image ? "" : (ad.gradient ?? "bg-aurora")
      }`}
    >
      {ad.image ? (
        <>
          {/* Plain <img>, matching hero-banner and hero-carousel: ad artwork is
              operator-supplied and can live on any host, whereas next/image
              throws at render for a hostname missing from `remotePatterns` —
              one ad pointing at an unlisted CDN would take the page down. */}
          {/* biome-ignore lint/performance/noImgElement: arbitrary operator-supplied host */}
          <img
            src={ad.image}
            alt=""
            loading="lazy"
            className="absolute inset-0 size-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
          {/* Scrim: artwork can be any brightness, so the copy needs a
              guaranteed contrast floor. */}
          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent" />
        </>
      ) : (
        <div className="absolute inset-0 bg-grid opacity-20" />
      )}

      <div className="relative mt-auto p-5">
        <p
          className={`font-display font-bold leading-tight ${wide ? "text-xl" : "text-base"} ${
            ad.image ? "text-white" : "text-foreground"
          }`}
        >
          {ad.emoji ? `${ad.emoji} ` : ""}
          {ad.title}
        </p>
        {ad.subtitle && (
          <p className={`mt-1 text-sm ${ad.image ? "text-white/80" : "text-muted-foreground"}`}>
            {ad.subtitle}
          </p>
        )}
      </div>
    </div>
  );

  return ad.href ? (
    <Link href={safeHref(ad.href)} className="block h-full">
      {inner}
    </Link>
  ) : (
    <div className="h-full">{inner}</div>
  );
}

export function AdRail({
  placement = "home",
  heading,
}: {
  placement?: string;
  heading?: string;
}) {
  const { ads } = useLiveAds(placement);

  // Render nothing at all when the operator has published no ads, rather than
  // an empty bordered section that looks like a broken page.
  if (ads.length === 0) return null;

  const ordered = [...ads].sort((a, b) => a.sortOrder - b.sortOrder);

  return (
    <section className="container py-8" aria-label={heading ?? "Featured"}>
      {heading && (
        <h2 className="mb-4 font-display text-xl font-bold tracking-tight">{heading}</h2>
      )}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-8">
        {ordered.map((ad) => (
          <div
            key={ad.id}
            // Read by components/site/preview-highlight.tsx so the admin preview
            // can outline the tile an operator just saved. `relative` is required
            // for the "Changed" badge, which is absolutely positioned.
            data-cb-preview-id={`ad:${ad.id}`}
            className={cn("relative", spanClass(ad.column))}
          >
            <AdTile ad={ad} />
          </div>
        ))}
      </div>
    </section>
  );
}
