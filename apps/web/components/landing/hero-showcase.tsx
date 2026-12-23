"use client";

import { motion } from "framer-motion";
import { BadgeCheck, Bell, Boxes, ShieldCheck, Sparkles, TrendingDown, Truck, Zap } from "lucide-react";
import { NumberTicker } from "@/components/landing/number-ticker";
import { TiltCard } from "@/components/landing/tilt-card";

/**
 * Premium hero showcase — a 3D-tilting smart-product card with a live price
 * ticker, animated price-history sparkline, trust chips and floating feature
 * pills. Client component (uses framer-motion), imported by the homepage.
 */
export function HeroShowcase() {
  return (
    <div className="relative">
      <div className="absolute -inset-6 -z-10 rounded-[2.5rem] bg-gradient-to-br from-primary/25 via-fuchsia-500/15 to-cyan-400/20 blur-3xl" />

      <TiltCard glare tilt={10} className="glass-strong rounded-[2rem] p-6 shadow-glow">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-2">
            <span className="grid size-10 place-items-center rounded-xl bg-aurora bg-[length:200%_200%] text-white animate-aurora">
              <Sparkles className="size-5" />
            </span>
            <div>
              <p className="text-xs text-muted-foreground">AI Price Intelligence</p>
              <p className="font-display text-sm font-bold">Live deal radar</p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-1 text-xs font-bold text-emerald-400">
            <TrendingDown className="size-3.5" /> 33% off
          </span>
        </div>

        <div className="relative mt-5 overflow-hidden rounded-2xl border border-white/10">
          {/* biome-ignore lint/nursery/noImgElement: hero art, not a content image */}
          {/* biome-ignore lint/a11y/useAltText: decorative hero visual */}
          <img
            src="https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=900&q=80"
            alt=""
            className="aspect-[16/10] w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-background/80 via-transparent to-transparent" />
          <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-black/55 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur">
            <BadgeCheck className="size-3.5 text-emerald-400" /> CogniBazaar Assured
          </span>
          <div className="absolute bottom-3 left-3 right-3 flex items-end justify-between">
            <div>
              <p className="font-display text-lg font-bold text-white drop-shadow">Sony WH-CH720N</p>
              <p className="text-xs text-white/80">ANC · 35h battery · Multipoint</p>
            </div>
            <div className="text-right">
              <p className="font-display text-2xl font-extrabold text-white drop-shadow">
                ₹<NumberTicker value={9990} />
              </p>
              <p className="text-xs text-white/70 line-through">₹14,990</p>
            </div>
          </div>
        </div>

        <div className="mt-4 rounded-2xl border border-border bg-card/40 p-4">
          <div className="mb-2 flex items-center justify-between">
            <p className="text-xs font-semibold text-muted-foreground">90-day price history</p>
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-primary">
              <Bell className="size-3" /> Lowest ever
            </span>
          </div>
          <svg viewBox="0 0 320 70" className="h-16 w-full" role="img" aria-label="Price trend down to lowest">
            <defs>
              <linearGradient id="hs-spark" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#a78bfa" stopOpacity="0.45" />
                <stop offset="100%" stopColor="#a78bfa" stopOpacity="0" />
              </linearGradient>
            </defs>
            <motion.polyline
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 1.6, ease: "easeInOut" }}
              fill="none"
              stroke="#a78bfa"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              points="0,16 40,22 80,14 120,34 160,30 200,46 240,42 280,58 320,54"
            />
            <polygon
              fill="url(#hs-spark)"
              points="0,16 40,22 80,14 120,34 160,30 200,46 240,42 280,58 320,54 320,70 0,70"
            />
            <motion.circle
              initial={{ scale: 0 }}
              animate={{ scale: [0, 1.3, 1] }}
              transition={{ delay: 1.5, duration: 0.5 }}
              cx="320"
              cy="54"
              r="4"
              fill="#34d399"
            />
          </svg>
        </div>

        <div className="mt-4 grid grid-cols-3 gap-2">
          {[
            { icon: <Boxes className="size-4" />, label: "In stock", value: "200+" },
            { icon: <Truck className="size-4" />, label: "Delivery", value: "Today" },
            { icon: <ShieldCheck className="size-4" />, label: "Warranty", value: "2 yrs" },
          ].map((s) => (
            <div key={s.label} className="rounded-xl border border-border bg-secondary/40 p-2.5 text-center">
              <span className="mx-auto mb-1 grid size-7 place-items-center rounded-lg bg-primary/15 text-primary">
                {s.icon}
              </span>
              <p className="text-sm font-bold leading-none">{s.value}</p>
              <p className="mt-0.5 text-[10px] text-muted-foreground">{s.label}</p>
            </div>
          ))}
        </div>
      </TiltCard>

      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: [0, -8, 0] }}
        transition={{ opacity: { duration: 0.5 }, y: { duration: 4, repeat: Number.POSITIVE_INFINITY, ease: "easeInOut" } }}
        className="glass-strong absolute -left-4 top-24 hidden items-center gap-2 rounded-2xl px-3 py-2 shadow-glow sm:flex"
      >
        <span className="grid size-8 place-items-center rounded-lg bg-amber-500/20 text-amber-400">
          <Zap className="size-4" />
        </span>
        <div>
          <p className="text-xs font-bold leading-none">Price drop alert</p>
          <p className="text-[10px] text-muted-foreground">notifying 12.4k buyers</p>
        </div>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: [0, 8, 0] }}
        transition={{ opacity: { duration: 0.5, delay: 0.3 }, y: { duration: 4.5, repeat: Number.POSITIVE_INFINITY, ease: "easeInOut" } }}
        className="glass-strong absolute -right-3 bottom-16 hidden items-center gap-2 rounded-2xl px-3 py-2 shadow-glow sm:flex"
      >
        <span className="grid size-8 place-items-center rounded-lg bg-emerald-500/20 text-emerald-400">
          <BadgeCheck className="size-4" />
        </span>
        <div>
          <p className="text-xs font-bold leading-none">4.9★ verified</p>
          <p className="text-[10px] text-muted-foreground">2.1M ratings</p>
        </div>
      </motion.div>
    </div>
  );
}
