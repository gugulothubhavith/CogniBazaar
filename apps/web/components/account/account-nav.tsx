"use client";

import {
  Bell,
  Bug,
  FileText,
  Heart,
  KeyRound,
  HelpCircle,
  Languages,
  LayoutGrid,
  MapPin,
  MonitorSmartphone,
  MessageSquare,
  MessageSquareWarning,
  Package,
  RotateCcw,
  ShieldCheck,
  Star,
  User,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ComponentType } from "react";
import { cn } from "@/lib/utils";

type Item = { href: string; label: string; icon: ComponentType<{ className?: string }> };

const GROUPS: { title: string; items: Item[] }[] = [
  {
    title: "Orders",
    items: [
      { href: "/account/orders", label: "My Orders", icon: Package },
      { href: "/account/returns", label: "Returns & Replacements", icon: RotateCcw },
      { href: "/account/wishlist", label: "Wishlist", icon: Heart },
    ],
  },
  {
    title: "Profile",
    items: [
      { href: "/account/profile", label: "Edit Profile", icon: User },
      { href: "/account/security", label: "Password & Security", icon: KeyRound },
      { href: "/account/devices", label: "Devices & Sessions", icon: MonitorSmartphone },
      { href: "/account/addresses", label: "Saved Addresses", icon: MapPin },
    ],
  },
  {
    title: "Settings",
    items: [
      { href: "/account/language", label: "Select Language", icon: Languages },
      { href: "/account/notifications", label: "Notification Settings", icon: Bell },
      { href: "/account/privacy", label: "Privacy Center", icon: ShieldCheck },
    ],
  },
  {
    title: "My Activity",
    items: [{ href: "/account/reviews", label: "Reviews", icon: Star }],
  },
  {
    title: "Help & info",
    items: [
      { href: "/account/complaints", label: "Complaints", icon: MessageSquareWarning },
      { href: "/account/feedback", label: "Feedback & Information", icon: MessageSquare },
      { href: "/account/bug-reports", label: "Bug Reports", icon: Bug },
      { href: "/account/legal", label: "Terms, Policies & Licenses", icon: FileText },
      { href: "/help/faqs", label: "Browse FAQs", icon: HelpCircle },
    ],
  },
];

export function AccountNav() {
  const path = usePathname();
  return (
    <nav className="space-y-5">
      {GROUPS.map((g) => (
        <div key={g.title}>
          <p className="mb-1.5 px-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            {g.title}
          </p>
          <ul className="space-y-0.5">
            {g.items.map((it) => {
              const active = path === it.href;
              const Icon = it.icon;
              return (
                <li key={it.href}>
                  <Link
                    href={it.href}
                    className={cn(
                      // min-h-11 keeps every row at a 44px touch target, which
                      // matters when this same nav is the mobile section list.
                      "flex min-h-11 items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition",
                      active
                        ? "bg-primary/10 font-semibold text-primary"
                        : "text-muted-foreground hover:bg-secondary hover:text-foreground",
                    )}
                  >
                    <Icon className="size-4 shrink-0" />
                    {it.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

/**
 * The destinations people actually reach for, as a horizontally scrolling chip
 * row. This exists so the phone layout does not have to put the full seventeen
 * -link nav above the page — that pushed every account page a screenful down,
 * and Next's scroll-and-focus handler then scrolled the content into view on
 * navigation, landing the shopper mid-page. Content stays at the top; this row
 * carries the common jumps; the full nav sits below the content.
 */
const QUICK: Item[] = [
  { href: "/account", label: "Overview", icon: LayoutGrid },
  { href: "/account/orders", label: "Orders", icon: Package },
  { href: "/account/returns", label: "Returns", icon: RotateCcw },
  { href: "/account/wishlist", label: "Wishlist", icon: Heart },
  { href: "/account/profile", label: "Profile", icon: User },
  { href: "/account/addresses", label: "Addresses", icon: MapPin },
  { href: "/account/security", label: "Security", icon: KeyRound },
];

export function AccountQuickNav({ className }: { className?: string }) {
  const path = usePathname();
  return (
    <nav
      aria-label="Account sections"
      className={cn("-mx-4 overflow-x-auto px-4 [scrollbar-width:none]", className)}
    >
      <ul className="flex w-max gap-2 pb-1">
        {QUICK.map((it) => {
          const active = path === it.href;
          const Icon = it.icon;
          return (
            <li key={it.href}>
              <Link
                href={it.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-h-10 items-center gap-2 whitespace-nowrap rounded-full border px-3.5 text-sm font-medium transition",
                  active
                    ? "border-primary/40 bg-primary/10 text-primary"
                    : "border-border bg-card/40 text-muted-foreground hover:text-foreground",
                )}
              >
                <Icon className="size-4 shrink-0" />
                {it.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
