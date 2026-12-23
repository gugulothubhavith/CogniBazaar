"use client";

import { MobileDrawer } from "@/components/site/mobile-drawer";
import { SearchCommand } from "@/components/site/search-command";
import { ThemeToggle } from "@/components/site/theme-toggle";
import { Button } from "@/components/ui/button";
import { CATEGORIES } from "@/lib/categories";
import { useLiveBanners } from "@/lib/data/use-cms";
import { useT } from "@/lib/i18n";
import { selectCount, useCart } from "@/lib/store/cart";
import { useEdgeSwipe } from "@/lib/use-edge-swipe";
import { cn } from "@/lib/utils";
import { Logo } from "@cognibazaar/brand";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronDown, Heart, Menu, ShoppingBag, Sparkles, User } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

const NAV: { key: string; href: string; label?: string }[] = [
  { key: "nav.rewards", href: "/rewards", label: "Rewards" },
  { key: "nav.collections", href: "/collections", label: "Collections" },
  { key: "nav.deals", href: "/deals" },
  { key: "nav.new", href: "/new" },
  { key: "nav.sell", href: "/seller" },
];

/**
 * Admin-managed top announcement strip. Polls the first active banner with
 * placement "announcement" (editable + on/off from the admin Banners page) so
 * edits reflect within seconds. Returns null when the admin has turned it off,
 * and while the very first fetch is still loading (avoids a stale flash).
 */
function AnnouncementBar() {
  const { banners, isLoading } = useLiveBanners("announcement");
  const banner = banners[0];

  if (isLoading || !banner) return null; // loading, or admin toggled it off

  const label = banner.subtitle ? `${banner.title} — ${banner.subtitle}` : banner.title;
  return (
    <div className="animate-aurora bg-aurora bg-[length:200%_100%] text-white">
      <Link
        href={banner.href || "#"}
        className="container flex h-9 items-center justify-center gap-2 text-xs font-medium transition-opacity hover:opacity-90"
      >
        <Sparkles className="size-3.5 shrink-0" />
        <span className="truncate">{label}</span>
      </Link>
    </div>
  );
}

export function SiteHeader() {
  const [scrolled, setScrolled] = useState(false);
  const [megaOpen, setMegaOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [isPhone, setIsPhone] = useState(false);
  const count = useCart(selectCount);
  const t = useT();

  useEffect(() => setMounted(true), []);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // The drawer is `lg:hidden`, so the edge gesture must be too — otherwise a
  // touchscreen laptop would open a menu that isn't rendered.
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 1023px)");
    const sync = () => setIsPhone(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  // Swipe in from the left edge to open, drag left to close (see MobileDrawer).
  useEdgeSwipe(() => setMobileOpen(true), { enabled: isPhone && !mobileOpen });

  return (
    <header className="sticky top-0 z-40">
      <AnnouncementBar />

      <div
        // `transition-colors` (not `transition-all`): animating backdrop-blur via
        // `transition-all` made the whole bar flicker when the scrolled state flips
        // on navigation (e.g. clicking Sell resets scroll to top). Colours only = smooth.
        className={cn(
          "border-b transition-colors duration-200",
          scrolled
            ? "glass-strong border-border/60"
            : "border-transparent bg-background/60 backdrop-blur-md",
        )}
      >
        <div className="container flex h-16 items-center gap-3">
          <button
            type="button"
            className="lg:hidden"
            onClick={() => setMobileOpen(true)}
            aria-label="Open menu"
          >
            <Menu />
          </button>

          <Link href="/" className="shrink-0">
            <Logo size={32} />
          </Link>

          <div
            className="relative hidden lg:block"
            onMouseEnter={() => setMegaOpen(true)}
            onMouseLeave={() => setMegaOpen(false)}
          >
            <button
              type="button"
              className="inline-flex items-center gap-1 rounded-lg px-3 py-2 text-sm font-semibold hover:bg-secondary"
            >
              {t("nav.categories")}
              <ChevronDown
                className={cn("size-4 transition-transform", megaOpen && "rotate-180")}
              />
            </button>
            <AnimatePresence>
              {megaOpen && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 10 }}
                  transition={{ duration: 0.18 }}
                  className="absolute left-0 top-full w-[min(900px,90vw)] pt-3"
                >
                  <div className="glass-strong grid grid-cols-3 gap-1 rounded-2xl p-3 shadow-2xl">
                    {CATEGORIES.map((c) => (
                      <Link
                        key={c.slug}
                        href={`/category/${c.slug}`}
                        className="group flex items-start gap-3 rounded-xl p-3 hover:bg-secondary"
                      >
                        <span
                          className={cn(
                            "grid size-10 shrink-0 place-items-center rounded-lg text-lg",
                            c.gradient,
                          )}
                        >
                          {c.emoji}
                        </span>
                        <span className="min-w-0">
                          <span className="block text-sm font-semibold">{c.name}</span>
                          <span className="block truncate text-xs text-muted-foreground">
                            {c.subcategories.slice(0, 3).join(" · ")}
                          </span>
                        </span>
                      </Link>
                    ))}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <SearchCommand />

          <nav className="ml-auto hidden items-center gap-1 lg:flex">
            {NAV.map((n) => (
              <Link
                key={n.href}
                href={n.href}
                className="rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground hover:bg-secondary hover:text-foreground"
              >
                {n.label ?? t(n.key)}
              </Link>
            ))}
          </nav>

          <div className="ml-auto flex items-center gap-1 lg:ml-2">
            <ThemeToggle />
            <Button asChild variant="ghost" size="icon" aria-label="Wishlist">
              <Link href="/account/wishlist">
                <Heart />
              </Link>
            </Button>
            <Button asChild variant="ghost" size="icon" aria-label="Account">
              <Link href="/account">
                <User />
              </Link>
            </Button>
            <Button asChild variant="ghost" size="icon" aria-label="Cart" className="relative">
              <Link href="/cart">
                <ShoppingBag />
                {mounted && count > 0 && (
                  <span className="absolute -right-0.5 -top-0.5 grid min-w-5 place-items-center rounded-full bg-primary px-1 text-[10px] font-bold text-primary-foreground">
                    {count}
                  </span>
                )}
              </Link>
            </Button>
          </div>
        </div>
      </div>

      <MobileDrawer open={mobileOpen} onClose={() => setMobileOpen(false)} />
    </header>
  );
}
