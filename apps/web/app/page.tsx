import { AdRail } from "@/components/cms/ad-rail";
import { HeroBanner } from "@/components/cms/hero-banner";
import { HeroAdCarousel } from "@/components/cms/hero-carousel";
import { PromoBanners } from "@/components/cms/promo-banners";
import { AuroraBackground } from "@/components/landing/aurora-background";
import { Hero3DBackdrop } from "@/components/landing/hero-3d-backdrop";
import { Marquee } from "@/components/landing/marquee";
import { NumberTicker } from "@/components/landing/number-ticker";
import { Reveal } from "@/components/landing/reveal";
import { SpotlightCard } from "@/components/landing/spotlight-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CATEGORIES } from "@/lib/categories";
import { fetchStats } from "@/lib/data/live";
import {
  ArrowRight,
  Boxes,
  LineChart,
  Quote,
  ShieldCheck,
  Sparkles,
  Star,
  Store,
  TrendingDown,
  Truck,
  Wand2,
} from "lucide-react";
import Link from "next/link";

const BRANDS = [
  "Apple",
  "Samsung",
  "Nike",
  "Sony",
  "Adidas",
  "Dell",
  "LG",
  "Canon",
  "Puma",
  "OnePlus",
  "boAt",
  "HP",
];

// Product promises we can actually stand behind — shown where template
// marketplaces put fabricated testimonials.
const PROMISES = [
  {
    quote:
      "Every product carries its full price history from the day it was listed — a discount here is provable, never a marketing trick.",
    name: "Price transparency",
    role: "Fair-price signals on every listing",
  },
  {
    quote:
      "Sellers are KYC-verified before a single listing goes live, and every order ships with a GST-compliant invoice and a trackable AWB.",
    name: "Verified sellers",
    role: "GSTIN + PAN checks at onboarding",
  },
  {
    quote:
      "Complaints are acknowledged within 48 hours by a named Grievance Officer — consumer protection built in, not bolted on.",
    name: "Accountable support",
    role: "Per the Consumer Protection (E-Commerce) Rules, 2020",
  },
];

// Stats are fetched uncached; other content (categories, brands) is static.
export const revalidate = 600;

export default async function HomePage() {
  const stats = await fetchStats();
  const STATS: { value: number; decimals?: number; suffix: string; label: string }[] = stats
    ? [
        { value: stats.products, suffix: "", label: "Products live" },
        { value: stats.sellers, suffix: "", label: "Verified sellers" },
        { value: stats.categories, suffix: "", label: "Categories" },
        ...(stats.avgRating != null
          ? [{ value: stats.avgRating, decimals: 1, suffix: "★", label: "Avg. rating" }]
          : []),
      ]
    : [];
  return (
    <>
      {/* ───────────────────────── Hero ───────────────────────── */}
      <section className="relative overflow-hidden">
        <AuroraBackground />
        <div className="absolute inset-0 -z-10 bg-grid mask-fade-b opacity-60" />
        {/* Enhancement layer: loads three.js only on capable desktop viewports
            that haven't asked for reduced motion. See Hero3DBackdrop. */}
        <Hero3DBackdrop />
        <div className="container flex flex-col gap-5 pb-6 pt-2 lg:grid lg:grid-cols-2 lg:items-center lg:gap-12 lg:pb-8 lg:pt-14">

          {/* ─── Left column (desktop): text + HeroBanner ─── */}
          <div className="flex flex-col gap-5">
            {/* Heading — shown on mobile + desktop */}
            <div>
              <Reveal delay={0.05}>
                <h1 className="font-display text-[1.65rem] font-extrabold leading-[1.15] tracking-tight sm:text-4xl lg:text-7xl">
                  Shop the <span className="text-aurora">future</span>.
                  <br />
                  Today.
                </h1>
              </Reveal>
            </div>

            {/* Carousel — mobile only: right after heading */}
            <div className="lg:hidden">
              <HeroAdCarousel embedded />
            </div>

            {/* Description, buttons, stats */}
            <div>
              <Reveal delay={0.1}>
                <p className="max-w-md text-base text-muted-foreground lg:text-lg">
                  CogniBazaar is the intelligent B2B2C marketplace — a curated live catalog,
                  transparent price history on every product, and an experience engineered to feel
                  like magic.
                </p>
              </Reveal>
              <Reveal delay={0.15}>
                <div className="mt-5 flex flex-wrap items-center gap-3">
                  <Button asChild variant="aurora" size="lg">
                    <Link href="/categories">
                      Start shopping <ArrowRight />
                    </Link>
                  </Button>
                  <Button asChild variant="glass" size="lg">
                    <Link href="/seller">Become a seller</Link>
                  </Button>
                </div>
              </Reveal>
              {STATS.length > 0 && (
                <Reveal delay={0.2}>
                  <dl className="mt-8 grid max-w-md grid-cols-4 gap-4">
                    {STATS.map((s) => (
                      <div key={s.label}>
                        <dt className="font-display text-2xl font-bold">
                          <NumberTicker
                            value={s.value}
                            decimals={s.decimals ?? 0}
                            suffix={s.suffix}
                            delay={0.3}
                          />
                        </dt>
                        <dd className="text-xs text-muted-foreground">{s.label}</dd>
                      </div>
                    ))}
                  </dl>
                </Reveal>
              )}
            </div>

            {/* Admin campaign banners */}
            <HeroBanner className="!px-0 lg:pt-6" />
          </div>

          {/* ─── Right column (desktop only): carousel ─── */}
          <div className="hidden lg:relative lg:block">
            <Reveal delay={0.1}>
              <HeroAdCarousel embedded />
            </Reveal>
          </div>
        </div>

        {/* Brand marquee */}
        <div className="border-y border-border/60 py-6">
          <Marquee className="mask-fade-x" pauseOnHover>
            {BRANDS.map((b) => (
              <span
                key={b}
                className="font-display text-2xl font-bold text-muted-foreground/60 transition-colors hover:text-foreground"
              >
                {b}
              </span>
            ))}
          </Marquee>
        </div>
      </section>

      {/* ──────────── Admin-managed promo banners (live /cms/banners) ──────────── */}
      <PromoBanners placement="strip" />

      {/* ──────────── Admin-managed ads (live /cms/ads, 8-column grid) ──────────── */}
      <AdRail placement="home" heading="Featured" />

      {/* ─────────────────── Shop by category ─────────────────── */}
      <section className="container py-20">
        <Reveal className="mb-10 flex items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-3xl font-bold sm:text-4xl">Shop by category</h2>
            <p className="mt-2 text-muted-foreground">
              Everything you need, beautifully organized.
            </p>
          </div>
          <Button asChild variant="ghost">
            <Link href="/categories">
              View all <ArrowRight />
            </Link>
          </Button>
        </Reveal>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
          {CATEGORIES.map((c, i) => (
            <Reveal key={c.slug} delay={i * 0.03}>
              <Link
                href={`/category/${c.slug}`}
                className="group flex h-full flex-col items-center gap-3 rounded-2xl border border-border bg-card/40 p-6 text-center transition-all hover:-translate-y-1 hover:border-primary/40 hover:shadow-glow"
              >
                <span
                  className={`grid size-14 place-items-center overflow-hidden rounded-2xl text-3xl transition-transform group-hover:scale-110 ${c.gradient}`}
                >
                  {c.imageUrl ? (
                    // biome-ignore lint/a11y/useAltText: decorative category thumbnail
                    <img src={c.imageUrl} alt="" loading="lazy" className="size-full object-cover" />
                  ) : (
                    c.emoji
                  )}
                </span>
                <span className="text-sm font-semibold">{c.name}</span>
              </Link>
            </Reveal>
          ))}
        </div>
      </section>

      {/* ───────────── Highly-advanced features (bento) ───────────── */}
      <section className="container py-20">
        <Reveal className="mx-auto mb-12 max-w-2xl text-center">
          <Badge variant="glass" className="mb-4">
            Why CogniBazaar
          </Badge>
          <h2 className="font-display text-3xl font-bold sm:text-4xl">
            A marketplace that feels like the future
          </h2>
          <p className="mt-3 text-muted-foreground">
            Bento-grade engineering across discovery, trust, and delight.
          </p>
        </Reveal>

        <div className="grid auto-rows-[210px] grid-cols-1 gap-4 md:grid-cols-3">
          <Reveal className="md:col-span-2 md:row-span-2">
            <FeatureCard
              icon={<LineChart />}
              title="AI Price Intelligence"
              desc="Every product carries a complete price history from the day it launched. Our models score the fair price in real time, expose inflated “discounts”, and ping you the moment a genuine drop or restock happens — so you buy at the true bottom, never the marketing peak."
              className="h-full bg-gradient-to-br from-primary/15 via-transparent to-accent/10"
              big
              tags={[
                "Real-time fair-price score",
                "Drop & restock alerts",
                "12-month history",
                "Fake-discount detection",
              ]}
            >
              <PriceIntelligenceVisual />
            </FeatureCard>
          </Reveal>
          <Reveal>
            <FeatureCard
              icon={<Truck />}
              title="Tracked delivery"
              desc="Every order ships with a national courier and a live tracking link. You see their estimated window up front — we don't promise dates our carriers haven't given us."
              className="h-full"
              tags={["Live tracking", "Courier ETAs", "Delivery updates"]}
            />
          </Reveal>
          <Reveal>
            <FeatureCard
              icon={<ShieldCheck />}
              title="Bank-grade security"
              desc="256-bit encryption, passkeys and 2FA, device management, and an AI fraud engine screening every order — private by default."
              className="h-full"
              tags={["256-bit encryption", "Passkeys + 2FA", "PCI-DSS L1", "Fraud AI"]}
            />
          </Reveal>
          <Reveal>
            <FeatureCard
              icon={<Wand2 />}
              title="Immersive 3D & AR"
              desc="Spin products in full 360°, drop true-to-scale AR previews into your room, and check the real fit before you ever check out."
              className="h-full"
              tags={["360° spin", "AR room preview", "True-to-size"]}
            />
          </Reveal>
          <Reveal>
            <FeatureCard
              icon={<Boxes />}
              title="Personalized for you"
              desc="A living taste graph learns what you love and surfaces smart bundles, restock nudges, and deals tuned to you — never noisy spam."
              className="h-full"
              tags={["Taste graph", "Smart bundles", "Wishlist intel"]}
            />
          </Reveal>
          <Reveal className="md:col-span-1">
            <FeatureCard
              icon={<Store />}
              title="Seller Hub (B2B2C)"
              desc="Retailers reach millions with live analytics, price-history insights, bulk catalog tools, and guaranteed 48-hour payouts."
              className="h-full bg-gradient-to-br from-accent/15 to-transparent"
              tags={["Live analytics", "48-hr payouts", "Bulk tools"]}
            />
          </Reveal>
        </div>
      </section>

      {/* ───────────────────── Our promises ───────────────────── */}
      <section className="container py-20">
        <Reveal className="mx-auto mb-12 max-w-2xl text-center">
          <Badge variant="glass" className="mb-4">
            Our promises
          </Badge>
          <h2 className="font-display text-3xl font-bold sm:text-4xl">Built on transparency</h2>
          <p className="mt-3 text-muted-foreground">
            What you can hold us to — on every single order.
          </p>
        </Reveal>

        <div className="grid gap-6 md:grid-cols-3">
          {PROMISES.map((t, i) => (
            <Reveal key={t.name} delay={i * 0.06}>
              <SpotlightCard className="h-full rounded-3xl border border-border bg-card/40 p-7">
                <Quote className="size-7 text-primary/40" />
                <blockquote className="mt-4 text-sm leading-relaxed text-muted-foreground">
                  "{t.quote}"
                </blockquote>
                <div className="mt-6 flex items-center gap-3">
                  <span className="grid size-10 place-items-center rounded-full bg-aurora bg-[length:200%_200%] font-display font-bold text-white">
                    {t.name[0]}
                  </span>
                  <div>
                    <p className="text-sm font-semibold">{t.name}</p>
                    <p className="text-xs text-muted-foreground">{t.role}</p>
                  </div>
                </div>
              </SpotlightCard>
            </Reveal>
          ))}
        </div>
      </section>

      {/* ───────────────────── Seller CTA ───────────────────── */}
      <section className="container pb-24">
        <Reveal>
          <div className="bg-aurora relative overflow-hidden rounded-3xl bg-[length:200%_200%] p-10 text-white animate-aurora sm:p-14">
            <div className="absolute inset-0 bg-grid opacity-20" />
            <div className="relative flex flex-col items-start justify-between gap-6 lg:flex-row lg:items-center">
              <div className="max-w-xl">
                <div className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold backdrop-blur">
                  <Star className="size-3.5" /> B2B2C — built for retailers
                </div>
                <h2 className="font-display text-3xl font-bold sm:text-4xl">
                  Sell on CogniBazaar. Reach shoppers across India.
                </h2>
                <p className="mt-3 text-white/85">
                  List products, manage inventory, and watch real-time analytics — including the
                  price history your customers love.
                </p>
              </div>
              <Button asChild size="lg" className="bg-white text-primary hover:bg-white/90">
                <Link href="/seller">
                  Open your store <ArrowRight />
                </Link>
              </Button>
            </div>
          </div>
        </Reveal>
      </section>
    </>
  );
}

function FeatureCard({
  icon,
  title,
  desc,
  className,
  big,
  tags,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  desc: string;
  className?: string;
  big?: boolean;
  tags?: string[];
  children?: React.ReactNode;
}) {
  const text = (
    <div>
      <h3 className={`font-display font-bold ${big ? "text-2xl" : "text-lg"}`}>{title}</h3>
      <p className={`mt-2 text-sm text-muted-foreground ${big ? "max-w-xl" : ""}`}>{desc}</p>
      {tags && tags.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {tags.map((tg) => (
            <span
              key={tg}
              className="rounded-full border border-border bg-background/40 px-2.5 py-1 text-[11px] font-medium text-muted-foreground"
            >
              {tg}
            </span>
          ))}
        </div>
      )}
    </div>
  );

  return (
    <SpotlightCard
      className={`group flex h-full flex-col overflow-hidden rounded-3xl border border-border bg-card/40 p-6 transition-all hover:border-primary/40 ${big ? "" : "justify-between"} ${className ?? ""}`}
    >
      <div className="grid size-12 shrink-0 place-items-center rounded-2xl bg-primary/15 text-primary [&_svg]:size-6">
        {icon}
      </div>
      {big ? (
        <>
          <div className="mt-5">{text}</div>
          {children && <div className="mt-auto pt-5">{children}</div>}
        </>
      ) : (
        text
      )}
    </SpotlightCard>
  );
}

/**
 * Illustrative price-history sparkline for the AI Price Intelligence card.
 * Pure inline SVG (no chart dep); colour follows `currentColor` so it tracks
 * the theme primary in both light and dark modes.
 */
function PriceIntelligenceVisual() {
  // Static launch→today price path: trends down with realistic dips.
  const series = [8, 22, 18, 40, 34, 52, 44, 60, 38, 30, 46, 26, 20, 33, 16];
  const w = 100;
  const h = 38;
  const max = 64;
  const step = w / (series.length - 1);
  const pts = series.map((p, i) => [i * step, h - (p / max) * h] as const);
  const line = pts
    .map(([x, y], i) => `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`)
    .join(" ");
  const area = `${line} L${w},${h} L0,${h} Z`;
  const [lastX, lastY] = pts[pts.length - 1];

  return (
    <div className="rounded-2xl border border-border/70 bg-background/50 p-4 backdrop-blur">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="font-display text-2xl font-bold tracking-tight">₹42,990</p>
          <p className="text-xs text-muted-foreground">Lowest in 6 months</p>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-1 text-xs font-bold text-emerald-500">
          <TrendingDown className="size-3.5" /> 32% off launch
        </span>
      </div>
      <div className="mt-3 text-primary">
        <svg
          viewBox={`0 0 ${w} ${h}`}
          preserveAspectRatio="none"
          className="h-16 w-full overflow-visible"
          role="img"
          aria-label="Price history trending down to its lowest point"
        >
          <defs>
            <linearGradient id="cb-price-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="currentColor" stopOpacity="0.3" />
              <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path d={area} fill="url(#cb-price-fill)" />
          <path
            d={line}
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinejoin="round"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
          />
          <circle
            cx={lastX}
            cy={lastY}
            r="2.5"
            fill="currentColor"
            stroke="hsl(var(--background))"
            strokeWidth="1.5"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
      </div>
    </div>
  );
}
