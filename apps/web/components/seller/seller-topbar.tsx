"use client";

import { Logo } from "@cognibazaar/brand";
import {
  ChevronDown,
  LayoutDashboard,
  LogOut,
  MessagesSquare,
  MonitorSmartphone,
  Settings,
  ShoppingBag,
  Store,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/lib/auth";
import { isSellerProfile, useSellerMe } from "@/lib/data/use-seller";
import { setShoppingMode, useShoppingMode } from "@/lib/shopping-mode";
import { cn } from "@/lib/utils";

const STATUS_TONE: Record<string, string> = {
  approved: "bg-success/15 text-success",
  pending: "bg-warning/15 text-warning",
  rejected: "bg-destructive/15 text-destructive",
  suspended: "bg-destructive/15 text-destructive",
};

/** Production-grade seller top bar: brand, live store identity, and a seller
 *  account menu (profile, settings, messages, log out) — the seller-side
 *  equivalent of the customer account section. */
export function SellerTopbar() {
  const { user, isAuthed, ready, logout } = useAuth();
  const me = useSellerMe(ready && isAuthed);
  const shopping = useShoppingMode();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const profile = isSellerProfile(me.data) ? me.data : null;
  const storeName = profile?.name ?? user?.name ?? "Your store";
  const status = profile?.status ?? "pending";
  const initial = storeName.charAt(0).toUpperCase();

  const signOut = () => {
    logout();
    router.push("/login");
  };

  const menu = [
    { href: "/seller/dashboard", label: "Dashboard", icon: LayoutDashboard },
    { href: "/seller/settings", label: "Store & account settings", icon: Settings },
    { href: "/seller/messages", label: "Messages", icon: MessagesSquare },
    { href: "/seller/devices", label: "Devices & sessions", icon: MonitorSmartphone },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/85 backdrop-blur-md">
      <div className="container flex h-16 items-center justify-between gap-3">
        {/*
          The full lockup shows at every width. It does not shrink, so the brand
          link is `shrink-0` and the store button beside it is what gives way —
          previously the logo was allowed to compress and rendered clipped.
          Only the "Seller Hub" pill waits for `sm`, where there is room for it.
        */}
        <Link href="/seller/dashboard" className="flex shrink-0 items-center gap-2.5">
          <Logo size={28} />
          <span className="hidden items-center gap-2 sm:flex">
            <span className="h-5 w-px bg-border" />
            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-secondary px-2.5 py-1 text-xs font-semibold text-muted-foreground">
              <Store className="size-3.5" /> Seller Hub
            </span>
          </span>
        </Link>

        <div className="flex min-w-0 items-center gap-2">
          {/* While shopping is on, this is also the only way out from inside the
              portal — the storefront banner that ends it isn't rendered here. */}
          {shopping ? (
            <button
              type="button"
              onClick={() => setShoppingMode(false)}
              className="hidden items-center gap-1.5 rounded-xl border border-primary/40 bg-primary/10 px-3 py-2 text-sm font-medium text-primary transition hover:bg-primary/15 sm:inline-flex"
              title="You're currently able to browse the storefront as a customer."
            >
              <ShoppingBag className="size-4" /> Stop shopping as customer
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setShoppingMode(true);
                router.push("/");
              }}
              className="hidden items-center gap-1.5 rounded-xl border border-border bg-card/50 px-3 py-2 text-sm font-medium text-muted-foreground transition hover:border-primary/40 hover:text-foreground sm:inline-flex"
            >
              <ShoppingBag className="size-4" /> Shop as customer
            </button>
          )}

          <div ref={ref} className="relative">
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            className="flex items-center gap-2.5 rounded-xl border border-border bg-card/50 py-1.5 pl-1.5 pr-2.5 transition hover:border-primary/40"
          >
            <span className="bg-aurora grid size-8 place-items-center rounded-lg text-sm font-bold text-white">
              {initial}
            </span>
            {/* Store name and approval state are the seller's identity in this
                console — hiding them below `sm` left a phone showing nothing but
                an unlabelled avatar. They shrink instead of disappearing. */}
            <span className="min-w-0 text-left">
              <span className="block max-w-[92px] truncate text-sm font-semibold leading-tight sm:max-w-[160px]">
                {storeName}
              </span>
              <span
                className={cn(
                  "inline-block rounded px-1.5 text-[10px] font-semibold capitalize leading-4",
                  STATUS_TONE[status] ?? "bg-secondary text-muted-foreground",
                )}
              >
                {status}
              </span>
            </span>
            <ChevronDown
              className={cn("size-4 text-muted-foreground transition", open && "rotate-180")}
            />
          </button>

          {open && (
            <div className="absolute right-0 mt-2 w-64 overflow-hidden rounded-2xl border border-border bg-popover/95 shadow-xl backdrop-blur-md">
              <div className="border-b border-border p-3">
                <p className="truncate text-sm font-semibold">{storeName}</p>
                <p className="truncate text-xs text-muted-foreground">{user?.email}</p>
              </div>
              <nav className="p-1.5">
                {menu.map((m) => {
                  const Icon = m.icon;
                  return (
                    <Link
                      key={m.href}
                      href={m.href}
                      onClick={() => setOpen(false)}
                      className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-foreground transition hover:bg-secondary"
                    >
                      <Icon className="size-4 text-muted-foreground" />
                      {m.label}
                    </Link>
                  );
                })}
              </nav>
              <div className="border-t border-border p-1.5">
                <button
                  type="button"
                  onClick={signOut}
                  className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-destructive transition hover:bg-destructive/10"
                >
                  <LogOut className="size-4" /> Log out
                </button>
              </div>
            </div>
          )}
          </div>
        </div>
      </div>
    </header>
  );
}
