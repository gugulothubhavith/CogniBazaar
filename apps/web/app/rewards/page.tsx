"use client";

import { useQuery } from "@tanstack/react-query";
import {
  Award,
  Check,
  Crown,
  Flame,
  Gem,
  Lock,
  type LucideIcon,
  Medal,
  PenLine,
  ShoppingBag,
  ShoppingCart,
  Sparkles,
  Star,
  Target,
  Trophy,
  Wallet,
} from "lucide-react";
import Link from "next/link";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { cn, formatINR } from "@/lib/utils";

type Badge = { key: string; label: string; emoji: string; earned: boolean };
type Mission = { label: string; progress: number; target: number; reward: string; done: boolean };
type Me = {
  xp: number;
  level: number;
  tier: string;
  nextTierAt: number;
  progressPct: number;
  orders: number;
  spend: number;
  reviews: number;
  streak: number;
  badges: Badge[];
  missions: Mission[];
};
type LeaderRow = { name: string; xp: number; tier: string };

const TIER_STYLE: Record<string, string> = {
  Bronze: "from-amber-700/30 to-amber-500/10 text-amber-300 border-amber-600/30",
  Silver: "from-slate-400/30 to-slate-200/10 text-slate-200 border-slate-400/30",
  Gold: "from-yellow-500/30 to-yellow-300/10 text-yellow-300 border-yellow-500/30",
  Platinum: "from-cyan-400/30 to-cyan-200/10 text-cyan-200 border-cyan-400/30",
  Diamond: "from-sky-400/30 to-indigo-300/10 text-sky-200 border-sky-400/30",
  Elite: "from-fuchsia-500/30 to-violet-400/10 text-fuchsia-200 border-fuchsia-500/30",
};

function tierClass(tier: string) {
  return TIER_STYLE[tier] ?? TIER_STYLE.Bronze;
}

export default function RewardsPage() {
  const { isAuthed, ready } = useAuth();

  const meQuery = useQuery<Me>({
    queryKey: ["gamification", "me"],
    enabled: ready && isAuthed,
    queryFn: () => apiFetch<Me>("/api/gamification/me"),
  });

  const leaderboardQuery = useQuery<LeaderRow[]>({
    queryKey: ["gamification", "leaderboard"],
    enabled: ready,
    queryFn: () => apiFetch<LeaderRow[]>("/api/gamification/leaderboard", { auth: false }),
  });

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <header className="mb-8">
        <p className="inline-flex items-center gap-2 text-sm font-medium text-aurora">
          <Sparkles className="size-4" /> CogniBazaar Rewards
        </p>
        <h1 className="mt-2 font-display text-4xl font-bold tracking-tight">Your Rewards</h1>
        <p className="mt-1 text-muted-foreground">
          Earn XP, climb tiers, unlock badges and complete missions as you shop.
        </p>
      </header>

      {!ready ? (
        <div className="grid place-items-center rounded-2xl border border-border bg-card/40 py-24 text-muted-foreground">
          Loading…
        </div>
      ) : !isAuthed ? (
        <SignInPrompt />
      ) : (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="space-y-6 lg:col-span-2">
            {meQuery.isLoading ? (
              <SkeletonCard />
            ) : meQuery.isError || !meQuery.data ? (
              <ErrorCard onRetry={() => meQuery.refetch()} />
            ) : (
              <>
                <LevelCard me={meQuery.data} />
                <StatTiles me={meQuery.data} />
                <BadgesGrid badges={meQuery.data.badges} />
                <MissionsList missions={meQuery.data.missions} />
              </>
            )}
          </div>
          <div className="lg:col-span-1">
            <Leaderboard
              rows={leaderboardQuery.data ?? []}
              loading={leaderboardQuery.isLoading}
            />
          </div>
        </div>
      )}
    </div>
  );
}

function SignInPrompt() {
  return (
    <div className="grid place-items-center rounded-2xl border border-border bg-card/40 px-6 py-20 text-center">
      <span className="grid size-16 place-items-center rounded-2xl bg-aurora">
        <Trophy className="size-8 text-white" />
      </span>
      <h2 className="mt-5 font-display text-2xl font-bold">Sign in to view your rewards</h2>
      <p className="mt-2 max-w-md text-muted-foreground">
        Track your XP, tier, badges and missions. Every order and review earns you points.
      </p>
      <Link
        href="/login"
        className="mt-6 inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 font-medium text-primary-foreground transition-opacity hover:opacity-90"
      >
        <Trophy className="size-4" /> Sign in
      </Link>
    </div>
  );
}

function LevelCard({ me }: { me: Me }) {
  return (
    <div className="relative overflow-hidden rounded-2xl border border-border bg-card/40 p-6">
      <div className="absolute inset-0 -z-10 bg-aurora opacity-20" />
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm text-muted-foreground">Level</p>
          <p className="font-display text-5xl font-bold leading-none">{me.level}</p>
          <p className="mt-2 text-sm text-muted-foreground">
            <span className="font-semibold text-foreground">{me.xp.toLocaleString("en-IN")}</span> XP
          </p>
        </div>
        <span
          className={cn(
            "inline-flex items-center gap-2 rounded-full border bg-gradient-to-br px-4 py-1.5 text-sm font-semibold",
            tierClass(me.tier),
          )}
        >
          <Crown className="size-4" /> {me.tier}
        </span>
      </div>

      <div className="mt-6">
        <div className="mb-1.5 flex items-center justify-between text-xs text-muted-foreground">
          <span>Progress to next tier</span>
          <span>
            {me.xp.toLocaleString("en-IN")} / {me.nextTierAt.toLocaleString("en-IN")} XP
          </span>
        </div>
        <div className="h-3 w-full overflow-hidden rounded-full bg-secondary">
          <div
            className="h-full rounded-full bg-gradient-to-r from-primary to-aurora-foreground/60 transition-all"
            style={{ width: `${me.progressPct}%`, backgroundImage: "linear-gradient(90deg, var(--primary), #a78bfa)" }}
          />
        </div>
      </div>
    </div>
  );
}

function StatTiles({ me }: { me: Me }) {
  const tiles = [
    { label: "Orders", value: me.orders.toString(), icon: ShoppingBag },
    { label: "Total Spend", value: formatINR(me.spend), icon: Wallet },
    { label: "Reviews", value: me.reviews.toString(), icon: Star },
    { label: "Order Streak", value: `${me.streak} day${me.streak === 1 ? "" : "s"}`, icon: Flame },
  ];
  return (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
      {tiles.map((t) => (
        <div key={t.label} className="rounded-2xl border border-border bg-card/40 p-4">
          <t.icon className="size-5 text-primary" />
          <p className="mt-3 font-display text-xl font-bold">{t.value}</p>
          <p className="text-xs text-muted-foreground">{t.label}</p>
        </div>
      ))}
    </div>
  );
}

const BADGE_ICONS: Record<string, LucideIcon> = {
  first_order: ShoppingBag,
  shopaholic: ShoppingCart,
  big_spender: Gem,
  reviewer: PenLine,
  critic: Star,
  loyal: Medal,
};

function BadgesGrid({ badges }: { badges: Badge[] }) {
  return (
    <div className="rounded-2xl border border-border bg-card/40 p-6">
      <h2 className="mb-4 inline-flex items-center gap-2 font-display text-xl font-bold">
        <Award className="size-5 text-primary" /> Badges
      </h2>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {badges.map((b) => {
          const Icon = BADGE_ICONS[b.key] ?? Award;
          return (
          <div
            key={b.key}
            className={cn(
              "flex items-center gap-3 rounded-xl border p-3 transition-colors",
              b.earned
                ? "border-primary/40 bg-primary/5"
                : "border-border bg-secondary/20 opacity-60 grayscale",
            )}
          >
            <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-secondary">
              {b.earned ? (
                <Icon className="size-5 text-primary" />
              ) : (
                <Lock className="size-4 text-muted-foreground" />
              )}
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-medium">{b.label}</p>
              <p className="text-xs text-muted-foreground">{b.earned ? "Earned" : "Locked"}</p>
            </div>
          </div>
          );
        })}
      </div>
    </div>
  );
}

function MissionsList({ missions }: { missions: Mission[] }) {
  return (
    <div className="rounded-2xl border border-border bg-card/40 p-6">
      <h2 className="mb-4 inline-flex items-center gap-2 font-display text-xl font-bold">
        <Target className="size-5 text-primary" /> Missions
      </h2>
      <div className="space-y-4">
        {missions.map((m) => {
          const pct = Math.max(0, Math.min(100, Math.round((m.progress / m.target) * 100)));
          return (
            <div key={m.label}>
              <div className="mb-1.5 flex items-center justify-between text-sm">
                <span className={cn("inline-flex items-center gap-1 font-medium", m.done && "text-primary")}>
                  {m.done ? <Check className="size-3.5" /> : null}
                  {m.label}
                </span>
                <span className="text-xs font-medium text-muted-foreground">{m.reward}</span>
              </div>
              <div className="flex items-center gap-3">
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-secondary">
                  <div
                    className={cn("h-full rounded-full transition-all", m.done ? "bg-primary" : "bg-primary/60")}
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <span className="w-16 text-right text-xs text-muted-foreground">
                  {m.target >= 1000
                    ? `${formatINR(m.progress)} / ${formatINR(m.target)}`
                    : `${m.progress} / ${m.target}`}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Leaderboard({ rows, loading }: { rows: LeaderRow[]; loading: boolean }) {
  return (
    <div className="rounded-2xl border border-border bg-card/40 p-6">
      <h2 className="mb-4 inline-flex items-center gap-2 font-display text-xl font-bold">
        <Trophy className="size-5 text-primary" /> Leaderboard
      </h2>
      {loading ? (
        <p className="py-8 text-center text-sm text-muted-foreground">Loading…</p>
      ) : rows.length === 0 ? (
        <p className="py-8 text-center text-sm text-muted-foreground">No players yet.</p>
      ) : (
        <ol className="space-y-2">
          {rows.map((r, i) => (
            <li
              key={`${r.name}-${i}`}
              className="flex items-center gap-3 rounded-xl border border-border/60 bg-secondary/20 p-2.5"
            >
              <span
                className={cn(
                  "grid size-7 shrink-0 place-items-center rounded-full text-xs font-bold",
                  i === 0
                    ? "bg-yellow-500/20 text-yellow-300"
                    : i === 1
                      ? "bg-slate-400/20 text-slate-200"
                      : i === 2
                        ? "bg-amber-700/20 text-amber-300"
                        : "bg-secondary text-muted-foreground",
                )}
              >
                {i + 1}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{r.name}</p>
                <p className="text-xs text-muted-foreground">{r.tier}</p>
              </div>
              <span className="text-sm font-semibold">{r.xp.toLocaleString("en-IN")} XP</span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

function SkeletonCard() {
  return <div className="h-48 animate-pulse rounded-2xl border border-border bg-card/40" />;
}

function ErrorCard({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="grid place-items-center rounded-2xl border border-border bg-card/40 py-16 text-center">
      <p className="text-muted-foreground">Couldn’t load your rewards.</p>
      <button
        type="button"
        onClick={onRetry}
        className="mt-3 rounded-xl bg-secondary px-4 py-2 text-sm font-medium hover:bg-secondary/70"
      >
        Try again
      </button>
    </div>
  );
}
