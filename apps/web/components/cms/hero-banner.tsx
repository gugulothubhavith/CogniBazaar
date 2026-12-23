"use client";

import { type Campaign, trackCampaign, useActiveCampaigns } from "@/lib/data/use-campaigns";
import { safeHref } from "@/lib/url";
import { cn } from "@/lib/utils";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronLeft, ChevronRight, Sparkles } from "lucide-react";
import Link from "next/link";
import {
  type PointerEvent as ReactPointerEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

const AUTOPLAY_MS = 6000;
const SWIPE_THRESHOLD = 48; // px before a horizontal drag counts as a swipe

/** Respect the user's reduced-motion preference (no autoplay / no tilt). */
function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(mq.matches);
    const on = (e: MediaQueryListEvent) => setReduced(e.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return reduced;
}

/**
 * Advanced, admin-driven hero banner system. Renders the live `hero`-placement
 * campaigns from `/campaigns/active` as an auto-advancing, infinite-loop carousel
 * with per-`bannerType` visuals (image / video / 3D tilt / countdown /
 * AI-personalized / gradient). Pause-on-hover, prev/next, dots, touch-swipe,
 * reduced-motion aware, and fire-and-forget impression/click analytics.
 *
 * Renders nothing when there are no active campaigns, so the page's static hero
 * shows through.
 */
export function HeroBanner({ className }: { className?: string }) {
  const { campaigns } = useActiveCampaigns("hero");
  const reduced = usePrefersReducedMotion();
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const n = campaigns.length;

  // Keep index in range as the live campaign list changes.
  useEffect(() => {
    if (index >= n && n > 0) setIndex(0);
  }, [index, n]);

  const next = useCallback(() => setIndex((p) => (n ? (p + 1) % n : 0)), [n]);
  const prev = useCallback(() => setIndex((p) => (n ? (p - 1 + n) % n : 0)), [n]);

  // Auto-advance (skipped when reduced-motion, paused, or single slide).
  useEffect(() => {
    if (reduced || paused || n <= 1) return;
    const t = setInterval(() => setIndex((p) => (p + 1) % n), AUTOPLAY_MS);
    return () => clearInterval(t);
  }, [reduced, paused, n]);

  // ── Impression tracking: once per campaign per mount, when it becomes active.
  const seen = useRef<Set<string>>(new Set());
  useEffect(() => {
    const c = n ? campaigns[index % n] : undefined;
    if (!c) return;
    if (seen.current.has(c.id)) return;
    seen.current.add(c.id);
    trackCampaign(c.id, "impression");
  }, [campaigns, index, n]);

  // ── Touch / pointer swipe support.
  const dragX = useRef<number | null>(null);
  const onPointerDown = (e: ReactPointerEvent) => {
    dragX.current = e.clientX;
  };
  const onPointerUp = (e: ReactPointerEvent) => {
    if (dragX.current === null) return;
    const dx = e.clientX - dragX.current;
    dragX.current = null;
    if (Math.abs(dx) < SWIPE_THRESHOLD) return;
    if (dx < 0) next();
    else prev();
  };

  if (n === 0) return null;
  const current = campaigns[index % n];

  return (
    <section
      aria-label="Featured campaigns"
      aria-roledescription="carousel"
      className={cn("relative", className)}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
    >
      <div
        className="group relative overflow-hidden rounded-3xl border border-border shadow-elevated"
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
      >
        <div className="relative aspect-[16/9] w-full sm:aspect-[2/1] lg:aspect-[21/9]">
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.div
              key={current.id}
              initial={{ opacity: 0, scale: reduced ? 1 : 1.03 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: reduced ? 0 : 0.55, ease: "easeOut" }}
              className="absolute inset-0"
            >
              <Slide campaign={current} reduced={reduced} />
            </motion.div>
          </AnimatePresence>
        </div>

        {n > 1 && (
          <>
            <ArrowButton side="left" onClick={prev} />
            <ArrowButton side="right" onClick={next} />
            <div className="absolute bottom-4 left-1/2 z-20 flex -translate-x-1/2 gap-1.5">
              {campaigns.map((c, idx) => (
                <button
                  key={c.id}
                  type="button"
                  aria-label={`Go to campaign ${idx + 1}`}
                  aria-current={idx === index % n}
                  onClick={() => setIndex(idx)}
                  className={cn(
                    "h-1.5 rounded-full bg-white/60 transition-all",
                    idx === index % n ? "w-7 bg-white" : "w-1.5 hover:bg-white/80",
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

/** Renders one campaign slide, switching visuals on `bannerType`. */
function Slide({ campaign, reduced }: { campaign: Campaign; reduced: boolean }) {
  const ctaLabel = campaign.ctaLabel?.trim() || "Shop now";
  const showCountdown =
    campaign.bannerType === "countdown" || campaign.type === "flash_sale" || !!campaign.countdownTo;
  const mediaBg = !!campaign.image || campaign.bannerType === "video";

  const onCtaClick = () => trackCampaign(campaign.id, "click");

  // 3D tilt — only for banner3d and only when motion is allowed.
  const tilt = campaign.bannerType === "banner3d" && !reduced;

  const body = (
    <TiltShell enabled={tilt}>
      <div
        className={cn(
          "relative flex h-full w-full flex-col justify-center overflow-hidden p-8 sm:p-12 lg:p-16",
          mediaBg ? "text-white" : "text-foreground",
          !campaign.image &&
            campaign.bannerType !== "video" &&
            `bg-gradient-to-br ${campaign.gradient}`,
        )}
      >
        {/* Background layer per banner type */}
        {campaign.bannerType === "video" && campaign.videoUrl ? (
          <video
            src={campaign.videoUrl}
            autoPlay={!reduced}
            muted
            loop
            playsInline
            poster={campaign.image ?? undefined}
            className="absolute inset-0 size-full object-cover"
          />
        ) : campaign.image ? (
          <img src={campaign.image} alt="" className="absolute inset-0 size-full object-cover" />
        ) : (
          <div className="absolute inset-0 bg-grid opacity-20" />
        )}

        {/* Legibility scrim — only when there's media behind the text */}
        {mediaBg && (
          <div className="absolute inset-0 bg-gradient-to-r from-black/65 via-black/30 to-transparent" />
        )}

        <div className="relative max-w-xl">
          {campaign.bannerType === "ai_personalized" && (
            <span className={cn("mb-4 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold backdrop-blur", mediaBg ? "bg-white/15" : "bg-secondary/80")}>
              <Sparkles className="size-3.5" /> Personalized for you ✨
            </span>
          )}

          <p className="font-display text-3xl font-extrabold leading-[1.05] tracking-tight drop-shadow sm:text-5xl lg:text-6xl">
            {campaign.headline ?? campaign.name}
          </p>
          {campaign.subheadline && (
            <p className={cn("mt-3 max-w-md text-sm sm:text-lg", mediaBg ? "text-white/90" : "text-muted-foreground")}>{campaign.subheadline}</p>
          )}

          {showCountdown && campaign.countdownTo && (
            <CountdownTimer to={campaign.countdownTo} className="mt-5" />
          )}

          <span className={cn(
            "mt-6 inline-flex w-fit items-center gap-1.5 rounded-full px-5 py-2.5 text-sm font-bold shadow-lg transition-transform group-hover:scale-105",
            mediaBg ? "bg-white text-black" : "bg-primary text-primary-foreground"
          )}>
            {ctaLabel} →
          </span>
        </div>
      </div>
    </TiltShell>
  );

  return (
    <Link
      href={safeHref(campaign.ctaHref)}
      onClick={onCtaClick}
      className="block h-full"
      aria-label={campaign.headline ?? campaign.name}
    >
      {body}
    </Link>
  );
}

/** CSS 3D tilt on mouse move for `banner3d` campaigns. */
function TiltShell({ enabled, children }: { enabled: boolean; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [transform, setTransform] = useState<string>("");

  if (!enabled) return <div className="h-full w-full">{children}</div>;

  const onMove = (e: ReactPointerEvent) => {
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width - 0.5;
    const py = (e.clientY - rect.top) / rect.height - 0.5;
    const rotX = (-py * 8).toFixed(2);
    const rotY = (px * 10).toFixed(2);
    setTransform(`perspective(1100px) rotateX(${rotX}deg) rotateY(${rotY}deg) scale(1.02)`);
  };
  const reset = () => setTransform("");

  return (
    <div
      ref={ref}
      onPointerMove={onMove}
      onPointerLeave={reset}
      style={{ transform, transformStyle: "preserve-3d" }}
      className="h-full w-full transition-transform duration-200 ease-out [will-change:transform]"
    >
      {children}
    </div>
  );
}

/** Live days:hrs:min:sec countdown to an ISO target. */
function CountdownTimer({ to, className }: { to: string; className?: string }) {
  const target = useMemo(() => new Date(to).getTime(), [to]);
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const remaining = now === null ? 0 : Math.max(0, target - now);
  const d = Math.floor(remaining / 86_400_000);
  const h = Math.floor((remaining % 86_400_000) / 3_600_000);
  const m = Math.floor((remaining % 3_600_000) / 60_000);
  const s = Math.floor((remaining % 60_000) / 1000);
  const pad = (v: number) => String(v).padStart(2, "0");

  const units: [string, number][] = [
    ["Days", d],
    ["Hrs", h],
    ["Min", m],
    ["Sec", s],
  ];

  return (
    <div className={cn("flex items-center gap-2 font-mono", className)}>
      {units.map(([label, val]) => (
        <div key={label} className="flex flex-col items-center">
          <span className="grid min-w-[3rem] place-items-center rounded-lg bg-white/95 px-2 py-1.5 text-lg font-bold text-black tabular-nums">
            {now === null ? "--" : pad(val)}
          </span>
          <span className="mt-1 text-[10px] uppercase tracking-wide text-white/80">{label}</span>
        </div>
      ))}
    </div>
  );
}

function ArrowButton({ side, onClick }: { side: "left" | "right"; onClick: () => void }) {
  const Icon = side === "left" ? ChevronLeft : ChevronRight;
  return (
    <button
      type="button"
      aria-label={side === "left" ? "Previous campaign" : "Next campaign"}
      onClick={onClick}
      className={cn(
        "absolute top-1/2 z-20 grid size-10 -translate-y-1/2 place-items-center rounded-full bg-white/85 text-black opacity-0 shadow-lg transition-opacity hover:bg-white focus-visible:opacity-100 group-hover:opacity-100",
        side === "left" ? "left-3" : "right-3",
      )}
    >
      <Icon className="size-5" />
    </button>
  );
}
