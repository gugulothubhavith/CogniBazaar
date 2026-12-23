"use client";

import { Trophy } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/utils";

/**
 * Small nav-ready link to the Rewards page. Drop into any nav/menu.
 */
export function RewardsLink({ className }: { className?: string }) {
  return (
    <Link
      href="/rewards"
      className={cn(
        "inline-flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground",
        className,
      )}
    >
      <Trophy className="size-4 text-primary" />
      <span>Rewards</span>
    </Link>
  );
}
