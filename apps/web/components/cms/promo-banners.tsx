"use client";

import Link from "next/link";
import { safeHref } from "@/lib/url";
import { useLiveBanners } from "@/lib/data/use-cms";

/**
 * Live admin-managed promo strip. Polls active banners for the given placement
 * (via {@link useLiveBanners}, so admin edits reflect within seconds without a
 * refresh); renders nothing when the API is offline or there are no banners.
 */
export function PromoBanners({ placement = "strip" }: { placement?: string }) {
  const { banners } = useLiveBanners(placement);

  if (banners.length === 0) return null;

  return (
    <section className="container py-6" aria-label="Promotions">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {banners.map((b) => {
          const inner = (
            <div
              className={`group relative flex h-full min-h-[7rem] flex-col justify-between overflow-hidden rounded-3xl border border-border p-5 text-foreground transition-transform hover:-translate-y-0.5 ${
                b.gradient ?? "bg-aurora"
              }`}
            >
              <div className="absolute inset-0 bg-grid opacity-20" />
              <div className="relative">
                <p className="font-display text-lg font-bold leading-tight">{b.title}</p>
                {b.subtitle && <p className="mt-1 text-sm text-muted-foreground">{b.subtitle}</p>}
              </div>
              {b.cta && (
                <span className="relative mt-3 inline-flex w-fit items-center gap-1.5 rounded-full bg-secondary/80 px-3 py-1 text-xs font-semibold backdrop-blur transition-colors group-hover:bg-secondary">
                  {b.cta} →
                </span>
              )}
            </div>
          );
          return b.href ? (
            <Link key={b.id} href={safeHref(b.href)} className="block h-full">
              {inner}
            </Link>
          ) : (
            <div key={b.id} className="h-full">
              {inner}
            </div>
          );
        })}
      </div>
    </section>
  );
}
