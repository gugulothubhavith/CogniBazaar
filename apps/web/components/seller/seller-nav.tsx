"use client";

import {
  Boxes,
  CreditCard,
  LayoutDashboard,
  LineChart,
  MonitorSmartphone,
  MessagesSquare,
  MessageSquareWarning,
  Settings,
  ShoppingBag,
  Wallet,
  RotateCcw,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ComponentType } from "react";
import { cn } from "@/lib/utils";

export type SellerNavItem = {
  href: string;
  label: string;
  icon: ComponentType<{ className?: string }>;
};

export const SELLER_NAV_ITEMS: SellerNavItem[] = [
  { href: "/seller/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/seller/products", label: "Products", icon: Boxes },
  { href: "/seller/orders", label: "Orders", icon: ShoppingBag },
  { href: "/seller/complaints", label: "Complaints", icon: MessageSquareWarning },
  { href: "/seller/returns", label: "Returns", icon: RotateCcw },
  { href: "/seller/messages", label: "Messages", icon: MessagesSquare },
  { href: "/seller/analytics", label: "Analytics", icon: LineChart },
  { href: "/seller/payouts", label: "Payouts", icon: Wallet },
  { href: "/seller/settings", label: "Settings", icon: Settings },
  { href: "/seller/devices", label: "Devices", icon: MonitorSmartphone },
  { href: "/seller/subscriptions", label: "Subscriptions", icon: CreditCard },
];

/**
 * The destinations that earn a permanent slot in the phone tab bar. Everything
 * else in SELLER_NAV_ITEMS is reachable from the "More" sheet beside them.
 */
export const SELLER_PRIMARY_HREFS = [
  "/seller/dashboard",
  "/seller/orders",
  "/seller/products",
  "/seller/payouts",
] as const;

const ITEMS = SELLER_NAV_ITEMS;

export function SellerNav() {
  const path = usePathname();
  return (
    <nav className="space-y-0.5">
      {ITEMS.map((it) => {
        const active = path === it.href;
        const Icon = it.icon;
        return (
          <Link
            key={it.href}
            href={it.href}
            className={cn(
              "flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition",
              active
                ? "bg-primary/10 font-semibold text-primary"
                : "text-muted-foreground hover:bg-secondary hover:text-foreground",
            )}
          >
            <Icon className="size-4" />
            {it.label}
          </Link>
        );
      })}
    </nav>
  );
}
