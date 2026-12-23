"use client";

import { AnimatePresence, motion } from "framer-motion";
import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { type CmsBanner, useLiveBanners } from "@/lib/data/use-cms";
import { safeHref } from "@/lib/url";
import { cn } from "@/lib/utils";

/**
 * Flipkart/Amazon-style hero sale carousel, driven live by admin `hero` banners
 * (`/cms/banners?placement=hero`). Auto-rotates, supports a banner image or a
 * gradient, and polls so admin edits appear within seconds (no refresh).
 */
export function HeroAdCarousel({ embedded = false }: { embedded?: boolean }) {
  const { banners } = useLiveBanners("hero");
  const [i, setI] = useState(0);
  const n = banners.length;

  const go = useCallback((d: number) => setI((p) => (n ? (p + d + n) % n : 0)), [n]);

  // Keep index in range as banners change; auto-advance every 5s.
  useEffect(() => {
    if (i >= n && n > 0) setI(0);
  }, [i, n]);
  useEffect(() => {
    if (n <= 1) return;
    const t = setInterval(() => setI((p) => (p + 1) % n), 5000);
    return () => clearInterval(t);
  }, [n]);

  if (n === 0) return null;
  const b = banners[Math.min(i, n - 1)];

  return (
    <section className={embedded ? "relative" : "container pt-6"} aria-label="Featured promotions">
      <div className="group relative overflow-hidden rounded-3xl border border-border shadow-elevated">
        <div
          className={cn(
            "relative w-full",
            embedded ? "aspect-[4/3] sm:aspect-[5/4]" : "aspect-[21/9] sm:aspect-[3/1]",
          )}
        >
          <AnimatePresence mode="popLayout">
            <motion.div
              key={b.id}
              initial={{ opacity: 0, scale: 1.02 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.5, ease: "easeOut" }}
              className="absolute inset-0"
            >
              <Slide banner={b} />
            </motion.div>
          </AnimatePresence>
        </div>

        {n > 1 && (
          <>
            <CarouselButton side="left" onClick={() => go(1)} />
            <CarouselButton side="right" onClick={() => go(-1)} />
            <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 gap-1.5">
              {banners.map((bn, idx) => (
                <button
                  key={bn.id}
                  type="button"
                  aria-label={`Go to slide ${idx + 1}`}
                  onClick={() => setI(idx)}
                  className={cn(
                    "h-1.5 rounded-full bg-white/60 transition-all",
                    idx === i ? "w-6 bg-white" : "w-1.5 hover:bg-white/80",
                  )}
                />
              ))}
            </div>
          </>
        )}
      </div>
    </section>
  );
}

function Slide({ banner }: { banner: CmsBanner }) {
  const hasImage = !!banner.image;
  const inner = (
    <div
      className={cn(
        "relative flex h-full w-full flex-col justify-center overflow-hidden p-8 sm:p-12",
        hasImage
          ? "text-white"
          : "text-foreground",
        !hasImage && (banner.gradient ?? "bg-aurora"),
      )}
    >
      {hasImage && (
        // biome-ignore lint/nursery/noImgElement: full-bleed remote banner art
        // biome-ignore lint/a11y/useAltText: decorative; title conveys meaning
        <img src={banner.image ?? ""} alt="" className="absolute inset-0 size-full object-cover" />
      )}
      {/* Legibility scrim: only for image backgrounds */}
      {hasImage && (
        <div className="absolute inset-0 bg-gradient-to-r from-black/55 via-black/25 to-transparent" />
      )}
      <div className="relative max-w-xl">
        <p className="font-display text-3xl font-extrabold leading-tight drop-shadow sm:text-5xl">
          {banner.title}
        </p>
        {banner.subtitle && (
          <p className={cn("mt-3 max-w-md text-sm sm:text-lg", hasImage ? "text-white/90" : "text-muted-foreground")}>
            {banner.subtitle}
          </p>
        )}
        {banner.cta && (
          <span className={cn(
            "mt-5 inline-flex w-fit items-center gap-1.5 rounded-full px-5 py-2.5 text-sm font-bold shadow-lg transition-transform group-hover:scale-105",
            hasImage
              ? "bg-white text-black"
              : "bg-primary text-primary-foreground"
          )}>
            {banner.cta} →
          </span>
        )}
      </div>
    </div>
  );
  return banner.href ? (
    <Link href={safeHref(banner.href)} className="block h-full">
      {inner}
    </Link>
  ) : (
    inner
  );
}

function CarouselButton({ side, onClick }: { side: "left" | "right"; onClick: () => void }) {
  const Icon = side === "left" ? ChevronRight : ChevronLeft;
  return (
    <button
      type="button"
      aria-label={side === "left" ? "Next" : "Previous"}
      onClick={onClick}
      className={cn(
        "absolute top-1/2 z-10 grid size-10 -translate-y-1/2 place-items-center rounded-full bg-white/85 text-black opacity-0 shadow-lg transition-opacity hover:bg-white group-hover:opacity-100",
        side === "left" ? "left-3" : "right-3",
      )}
    >
      <Icon className="size-5" />
    </button>
  );
}
