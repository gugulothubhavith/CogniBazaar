"use client";

import { useAuth } from "@/lib/auth";
import { CATEGORIES } from "@/lib/categories";
import { useT } from "@/lib/i18n";
import { selectCount, useCart } from "@/lib/store/cart";
import { useSettings } from "@/lib/store/settings";
import { cn } from "@/lib/utils";
import { Logo } from "@cognibazaar/brand";
import { motion } from "framer-motion";
import {
  ChevronDown,
  ChevronRight,
  Gift,
  Globe,
  HeadphonesIcon,
  Heart,
  LogIn,
  Moon,
  Package,
  Scale,
  ShoppingBag,
  Sparkles,
  Store,
  Sun,
  Tag,
  User,
  X,
} from "lucide-react";
import { useTheme } from "next-themes";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

/**
 * The storefront's mobile navigation.
 *
 * Replaces a flat list of links with the structure a large marketplace actually
 * needs on a phone: who you are, then what you came for (orders, wishlist,
 * rewards), then the catalogue as a two-level accordion, then the settings and
 * help people go looking for. Everything a shopper can reach from the desktop
 * header is reachable here — the previous version omitted account, orders,
 * legal and language entirely.
 */

const SHORTCUTS = [
  { href: "/account/orders", label: "My orders", icon: Package },
  { href: "/account/wishlist", label: "Wishlist", icon: Heart },
  { href: "/rewards", label: "Rewards", icon: Gift },
  { href: "/cart", label: "Cart", icon: ShoppingBag },
];

const DISCOVER = [
  { href: "/deals", label: "Deals", icon: Tag },
  { href: "/new", label: "New arrivals", icon: Sparkles },
  { href: "/collections", label: "Collections", icon: Store },
];

const HELP = [
  { href: "/help/faqs", label: "Help & FAQs", icon: HeadphonesIcon },
  { href: "/legal", label: "Legal & policies", icon: Scale },
];

export function MobileDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { user, isAuthed, ready } = useAuth();
  const count = useCart(selectCount);
  const language = useSettings((s) => s.language);
  const { resolvedTheme, setTheme } = useTheme();
  const t = useT();
  const [expanded, setExpanded] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  // Live offset while a finger is dragging the panel closed.
  const dragStart = useRef<number | null>(null);
  const [dragX, setDragX] = useState(0);

  // A fresh open must not inherit the last drag's offset.
  useEffect(() => {
    if (open) {
      dragStart.current = null;
      setDragX(0);
    }
  }, [open]);

  // A drawer that scrolls the page behind it feels broken, and Escape is the
  // gesture keyboard and screen-reader users reach for first.
  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      document.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  const isDark = resolvedTheme === "dark";

  // Nothing is rendered while closed.
  //
  // This deliberately does not use AnimatePresence. With it, the panel animated
  // out correctly but was never unmounted — a permanent
  // `role="dialog" aria-modal="true"` node sat off-screen in the accessibility
  // tree, which a screen reader can still land in and which claims to be a modal
  // over a page it no longer covers. A CSS transition on a plainly-mounted
  // element gives the same slide with none of that ambiguity: closed means gone.
  if (!open) return null;

  return (
    <>
      {/* Tapping the backdrop dismisses. It carries no keyboard handler on
          purpose: Escape already closes the drawer, and the close button is the
          focusable control — a focusable backdrop would just be a second stop
          on the way there. */}
      <button
        type="button"
        tabIndex={-1}
        aria-hidden
        onClick={onClose}
        className="fixed inset-0 z-50 animate-in fade-in cursor-default bg-black/50 duration-200 lg:hidden"
      />
      <motion.div
        initial={{ x: "-100%" }}
        animate={{ x: dragX }}
        transition={
          // While a finger is on the panel it must track it exactly; the spring
          // is only for the open and snap-back animations.
          dragStart.current !== null
            ? { duration: 0 }
            : { type: "spring", damping: 32, stiffness: 320 }
        }
        onTouchStart={(e) => {
          if (e.touches.length !== 1) return;
          dragStart.current = e.touches[0].clientX;
        }}
        onTouchMove={(e) => {
          if (dragStart.current === null || e.touches.length !== 1) return;
          // Leftwards only; pulling right must not detach the panel from the edge.
          setDragX(Math.min(0, e.touches[0].clientX - dragStart.current));
        }}
        onTouchEnd={() => {
          const moved = dragX;
          dragStart.current = null;
          setDragX(0);
          if (moved < -90) onClose();
        }}
        // biome-ignore lint/a11y/useSemanticElements: a native <dialog> would
        // need showModal() and its own top-layer/backdrop handling, which does
        // not compose with the slide animation; role="dialog" + aria-modal is
        // the standard mapping for a drawer.
        role="dialog"
        aria-modal="true"
        aria-label="Menu"
        className="fixed inset-y-0 left-0 z-50 flex w-[86vw] max-w-sm touch-pan-y flex-col bg-background lg:hidden"
      >
        {/* ── Identity ── */}
        <div className="bg-aurora px-5 pb-5 pt-4 text-white">
          <div className="flex items-center justify-between">
            <Logo size={26} />
            <button type="button" onClick={onClose} aria-label="Close menu">
              <X className="size-5" />
            </button>
          </div>

          {ready && isAuthed ? (
            <Link href="/account" onClick={onClose} className="mt-4 flex items-center gap-3">
              <span className="grid size-11 shrink-0 place-items-center rounded-full bg-white/20 text-lg font-bold backdrop-blur">
                {(user?.name ?? "?").charAt(0).toUpperCase()}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold">{user?.name}</span>
                <span className="block truncate text-xs text-white/80">{user?.email}</span>
              </span>
              <ChevronRight className="size-4 shrink-0 text-white/70" />
            </Link>
          ) : (
            <div className="mt-4">
              <p className="text-sm text-white/85">Sign in for orders, wishlist and rewards.</p>
              <Link
                href="/login"
                onClick={onClose}
                className="mt-2.5 inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-sm font-semibold text-foreground"
              >
                <LogIn className="size-4" /> Sign in or create an account
              </Link>
            </div>
          )}
        </div>

        <div className="flex-1 overflow-y-auto overscroll-contain pb-8">
          {/* ── Shortcuts ── */}
          <div className="grid grid-cols-4 gap-1 border-b border-border px-3 py-3">
            {SHORTCUTS.map((s) => {
              const Icon = s.icon;
              return (
                <Link
                  key={s.href}
                  href={s.href}
                  onClick={onClose}
                  className="flex flex-col items-center gap-1.5 rounded-xl px-1 py-2 text-center hover:bg-secondary"
                >
                  <span className="relative grid size-9 place-items-center rounded-full bg-secondary text-foreground">
                    <Icon className="size-4" />
                    {s.href === "/cart" && mounted && count > 0 ? (
                      <span className="absolute -right-1 -top-1 grid min-w-4 place-items-center rounded-full bg-primary px-1 text-[10px] font-bold text-primary-foreground">
                        {count}
                      </span>
                    ) : null}
                  </span>
                  <span className="text-[11px] font-medium leading-tight">{s.label}</span>
                </Link>
              );
            })}
          </div>

          {/* ── Categories: two-level accordion ── */}
          <Group label={t("nav.categories")}>
            {CATEGORIES.map((c) => {
              const isOpen = expanded === c.slug;
              return (
                <div key={c.slug}>
                  <div className="flex items-stretch">
                    <Link
                      href={`/category/${c.slug}`}
                      onClick={onClose}
                      className="flex flex-1 items-center gap-3 rounded-lg px-3 py-2.5 hover:bg-secondary"
                    >
                      <span
                        className={cn(
                          "grid size-8 shrink-0 place-items-center rounded-lg text-base",
                          c.gradient,
                        )}
                      >
                        {c.emoji}
                      </span>
                      <span className="text-sm font-medium">{c.name}</span>
                    </Link>
                    {c.subcategories.length > 0 ? (
                      <button
                        type="button"
                        onClick={() => setExpanded(isOpen ? null : c.slug)}
                        aria-expanded={isOpen}
                        aria-label={`${isOpen ? "Hide" : "Show"} ${c.name} subcategories`}
                        className="grid w-10 place-items-center rounded-lg text-muted-foreground hover:bg-secondary"
                      >
                        <ChevronDown
                          className={cn("size-4 transition-transform", isOpen && "rotate-180")}
                        />
                      </button>
                    ) : null}
                  </div>
                  {isOpen ? (
                    <div className="ml-11 space-y-0.5 border-l border-border pl-3">
                      {c.subcategories.map((sub) => (
                        <Link
                          key={sub}
                          href={`/category/${c.slug}?sub=${encodeURIComponent(sub)}`}
                          onClick={onClose}
                          className="block rounded-lg px-3 py-2 text-sm text-muted-foreground hover:bg-secondary hover:text-foreground"
                        >
                          {sub}
                        </Link>
                      ))}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </Group>

          <Group label="Discover">
            {DISCOVER.map((d) => (
              <Row key={d.href} {...d} onClose={onClose} />
            ))}
          </Group>

          {/* ── Preferences ── */}
          <Group label="Preferences">
            <Row href="/account/language" label="Language" icon={Globe} onClose={onClose}>
              <span className="text-xs uppercase text-muted-foreground">
                {(language ?? "en").split("-")[0]}
              </span>
            </Row>
            <button
              type="button"
              onClick={() => setTheme(isDark ? "light" : "dark")}
              className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left hover:bg-secondary"
            >
              <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-secondary">
                {mounted && isDark ? <Sun className="size-4" /> : <Moon className="size-4" />}
              </span>
              <span className="flex-1 text-sm font-medium">
                {mounted && isDark ? "Light mode" : "Dark mode"}
              </span>
            </button>
          </Group>

          <Group label="Help">
            {HELP.map((h) => (
              <Row key={h.href} {...h} onClose={onClose} />
            ))}
          </Group>

          {/* ── Sell with us ── */}
          <div className="px-3 pt-3">
            <Link
              href="/seller"
              onClick={onClose}
              className="flex items-center gap-3 rounded-xl border border-border bg-card/50 p-3.5 transition hover:border-primary/40"
            >
              <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary/15 text-primary">
                <Store className="size-4" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold">Sell on CogniBazaar</span>
                <span className="block text-xs text-muted-foreground">
                  Reach shoppers nationwide
                </span>
              </span>
              <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
            </Link>
          </div>

          {ready && isAuthed ? (
            <div className="px-3 pt-2">
              <Row href="/account" label="Account settings" icon={User} onClose={onClose} />
            </div>
          ) : null}
        </div>
      </motion.div>
    </>
  );
}

function Group({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="border-b border-border px-3 py-3">
      <p className="px-3 pb-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
        {label}
      </p>
      <div className="space-y-0.5">{children}</div>
    </div>
  );
}

function Row({
  href,
  label,
  icon: Icon,
  onClose,
  children,
}: {
  href: string;
  label: string;
  icon: typeof Package;
  onClose: () => void;
  children?: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      onClick={onClose}
      className="flex items-center gap-3 rounded-lg px-3 py-2.5 hover:bg-secondary"
    >
      <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-secondary">
        <Icon className="size-4" />
      </span>
      <span className="flex-1 text-sm font-medium">{label}</span>
      {children ?? <ChevronRight className="size-4 text-muted-foreground" />}
    </Link>
  );
}
