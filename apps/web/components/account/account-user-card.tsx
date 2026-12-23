"use client";

import { useAuth } from "@/lib/auth";

/** Sidebar identity card — real session user, no mock. */
export function AccountUserCard() {
  const { user, ready } = useAuth();
  const initial = user?.name?.trim()?.[0]?.toUpperCase() ?? "?";

  return (
    <div className="mb-5 flex items-center gap-3 rounded-2xl border border-border bg-card/40 p-4">
      <div className="bg-aurora grid size-12 shrink-0 place-items-center rounded-full font-display text-xl font-bold text-white">
        {initial}
      </div>
      <div className="min-w-0">
        <p className="truncate font-semibold">{ready ? (user?.name ?? "Guest") : "…"}</p>
        <p className="truncate text-xs text-muted-foreground">
          {ready ? (user?.email ?? "Sign in to see your account") : ""}
        </p>
      </div>
    </div>
  );
}
