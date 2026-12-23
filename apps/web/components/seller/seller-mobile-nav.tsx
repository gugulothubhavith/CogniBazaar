"use client";

import { useAuth } from "@/lib/auth";
import { SELLER_NAV_ITEMS, SELLER_PRIMARY_HREFS } from "@/components/seller/seller-nav";
import { setShoppingMode, useShoppingMode } from "@/lib/shopping-mode";
import { cn } from "@/lib/utils";
import { LogOut, MoreHorizontal, ShoppingBag, X } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";

/**
 * The seller portal's phone navigation.
 *
 * The portal previously rendered its ten-link sidebar as a plain stacked list
 * above the page on mobile: a seller signing in on a phone got a wall of links
 * and had to scroll past all of them to reach the dashboard. A persistent tab
 * bar is what every seller console people already use does — the four
 * destinations a seller opens daily stay one thumb-press away, and the rest
 * live behind "More" rather than being deleted from the phone entirely.
 */

const PRIMARY = SELLER_NAV_ITEMS.filter((i) =>
  (SELLER_PRIMARY_HREFS as readonly string[]).includes(i.href),
).sort(
  (a, b) =>
    (SELLER_PRIMARY_HREFS as readonly string[]).indexOf(a.href) -
    (SELLER_PRIMARY_HREFS as readonly string[]).indexOf(b.href),
);

const SECONDARY = SELLER_NAV_ITEMS.filter(
  (i) => !(SELLER_PRIMARY_HREFS as readonly string[]).includes(i.href),
);

export function SellerMobileNav() {
  const path = usePathname();
  const router = useRouter();
  const { logout } = useAuth();
  const shopping = useShoppingMode();
  const [moreOpen, setMoreOpen] = useState(false);

  // A sheet that leaves the page scrolling behind it reads as a rendering bug,
  // and Escape is the first thing a keyboard user reaches for.
  useEffect(() => {
    if (!moreOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMoreOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      document.removeEventListener("keydown", onKey);
    };
  }, [moreOpen]);

  // Route changes must dismiss the sheet, or it stays over the page it opened.
  useEffect(() => setMoreOpen(false), [path]);

  const moreActive = SECONDARY.some((i) => i.href === path);

  return (
    <>
      {moreOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            tabIndex={-1}
            aria-hidden
            onClick={() => setMoreOpen(false)}
            className="absolute inset-0 cursor-default bg-black/50 animate-in fade-in duration-200"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="More seller sections"
            className="absolute inset-x-0 bottom-0 max-h-[80vh] overflow-y-auto overscroll-contain rounded-t-3xl border-t border-border bg-background pb-[calc(env(safe-area-inset-bottom)+1rem)] animate-in slide-in-from-bottom duration-200"
          >
            <div className="sticky top-0 flex items-center justify-between border-b border-border bg-background px-5 py-4">
              <p className="font-display text-lg font-bold">More</p>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                aria-label="Close"
                className="grid size-9 place-items-center rounded-lg text-muted-foreground hover:bg-secondary"
              >
                <X className="size-5" />
              </button>
            </div>

            <ul className="grid grid-cols-3 gap-2 p-4">
              {SECONDARY.map((it) => {
                const Icon = it.icon;
                const active = path === it.href;
                return (
                  <li key={it.href}>
                    <Link
                      href={it.href}
                      className={cn(
                        "flex min-h-[5.5rem] flex-col items-center justify-center gap-2 rounded-2xl border p-3 text-center transition",
                        active
                          ? "border-primary/40 bg-primary/10 text-primary"
                          : "border-border bg-card/40 text-muted-foreground hover:text-foreground",
                      )}
                    >
                      <Icon className="size-5 shrink-0" />
                      <span className="text-xs font-medium leading-tight">{it.label}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>

            <div className="space-y-1 border-t border-border p-3">
              <button
                type="button"
                onClick={() => {
                  setShoppingMode(!shopping);
                  if (!shopping) router.push("/");
                }}
                className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-left text-sm font-medium transition hover:bg-secondary"
              >
                <ShoppingBag className="size-4 shrink-0 text-muted-foreground" />
                {shopping ? "Stop shopping as customer" : "Shop as customer"}
              </button>
              <button
                type="button"
                onClick={() => {
                  logout();
                  router.push("/login");
                }}
                className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-left text-sm font-medium text-destructive transition hover:bg-destructive/10"
              >
                <LogOut className="size-4 shrink-0" /> Log out
              </button>
            </div>
          </div>
        </div>
      )}

      <nav
        aria-label="Seller sections"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden"
      >
        <ul className="grid grid-cols-5">
          {PRIMARY.map((it) => {
            const Icon = it.icon;
            const active = path === it.href;
            return (
              <li key={it.href}>
                <Link
                  href={it.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex min-h-14 flex-col items-center justify-center gap-1 px-1 py-2 transition",
                    active ? "text-primary" : "text-muted-foreground",
                  )}
                >
                  <Icon className="size-5 shrink-0" />
                  <span className="text-[10px] font-medium leading-none">{it.label}</span>
                </Link>
              </li>
            );
          })}
          <li>
            <button
              type="button"
              onClick={() => setMoreOpen(true)}
              aria-expanded={moreOpen}
              className={cn(
                "flex min-h-14 w-full flex-col items-center justify-center gap-1 px-1 py-2 transition",
                moreOpen || moreActive ? "text-primary" : "text-muted-foreground",
              )}
            >
              <MoreHorizontal className="size-5 shrink-0" />
              <span className="text-[10px] font-medium leading-none">More</span>
            </button>
          </li>
        </ul>
      </nav>
    </>
  );
}
