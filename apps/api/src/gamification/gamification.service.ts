import { Injectable } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";

// XP thresholds → level index. level = highest index whose threshold <= xp.
const LEVELS = [0, 100, 300, 600, 1000, 1500, 2200, 3000, 4000, 5200, 6600, 8200, 10000, 12000, 15000];

// Tier boundaries (upper-exclusive) keyed by xp.
const TIERS: { name: string; max: number }[] = [
  { name: "Bronze", max: 500 },
  { name: "Silver", max: 2000 },
  { name: "Gold", max: 5000 },
  { name: "Platinum", max: 12000 },
  { name: "Diamond", max: 30000 },
  { name: "Elite", max: Number.POSITIVE_INFINITY },
];

export type Badge = { key: string; label: string; emoji: string; earned: boolean };
export type Mission = { label: string; progress: number; target: number; reward: string; done: boolean };

function computeXp(orders: number, reviews: number, spend: number): number {
  return orders * 100 + reviews * 40 + Math.floor(spend / 100);
}

function levelFromXp(xp: number): number {
  let level = 0;
  for (let i = 0; i < LEVELS.length; i++) {
    if (xp >= LEVELS[i]) level = i;
  }
  return level;
}

function tierFromXp(xp: number): { name: string; nextTierAt: number; progressPct: number } {
  let lower = 0;
  for (const t of TIERS) {
    if (xp < t.max) {
      const span = t.max - lower;
      const into = xp - lower;
      const progressPct =
        t.max === Number.POSITIVE_INFINITY ? 100 : Math.max(0, Math.min(100, Math.round((into / span) * 100)));
      const nextTierAt = t.max === Number.POSITIVE_INFINITY ? xp : t.max;
      return { name: t.name, nextTierAt, progressPct };
    }
    lower = t.max;
  }
  // Unreachable (Elite has Infinity max) but keeps types happy.
  return { name: "Elite", nextTierAt: xp, progressPct: 100 };
}

@Injectable()
export class GamificationService {
  constructor(private readonly prisma: PrismaService) {}

  async me(userId: string) {
    const [user, orderRows, reviews] = await Promise.all([
      this.prisma.user.findUnique({ where: { id: userId }, select: { id: true, name: true, createdAt: true } }),
      this.prisma.order.findMany({ where: { userId }, select: { total: true, createdAt: true } }),
      this.prisma.review.count({ where: { userId } }),
    ]);

    const orders = orderRows.length;
    const spend = orderRows.reduce((n, o) => n + o.total, 0);
    const xp = computeXp(orders, reviews, spend);
    const level = levelFromXp(xp);
    const { name: tier, nextTierAt, progressPct } = tierFromXp(xp);

    // Streak = number of distinct calendar days the user placed an order on.
    const days = new Set(orderRows.map((o) => o.createdAt.toISOString().slice(0, 10)));
    const streak = days.size;

    const ageDays = user
      ? Math.floor((Date.now() - user.createdAt.getTime()) / 86_400_000)
      : 0;

    const badges: Badge[] = [
      { key: "first_order", label: "First Order", emoji: "🛍️", earned: orders >= 1 },
      { key: "shopaholic", label: "Shopaholic", emoji: "🛒", earned: orders >= 5 },
      { key: "big_spender", label: "Big Spender", emoji: "💎", earned: spend >= 50000 },
      { key: "reviewer", label: "Reviewer", emoji: "✍️", earned: reviews >= 1 },
      { key: "critic", label: "Critic", emoji: "⭐", earned: reviews >= 5 },
      { key: "loyal", label: "Loyal Member", emoji: "🏅", earned: ageDays > 30 },
    ];

    const missions: Mission[] = [
      {
        label: "Place 3 orders",
        progress: Math.min(orders, 3),
        target: 3,
        reward: "+300 XP",
        done: orders >= 3,
      },
      {
        label: "Write 2 reviews",
        progress: Math.min(reviews, 2),
        target: 2,
        reward: "+80 XP",
        done: reviews >= 2,
      },
      {
        label: "Spend ₹10,000",
        progress: Math.min(spend, 10000),
        target: 10000,
        reward: "Gold tier",
        done: spend >= 10000,
      },
    ];

    return {
      xp,
      level,
      tier,
      nextTierAt,
      progressPct,
      orders,
      spend,
      reviews,
      streak,
      badges,
      missions,
    };
  }

  async leaderboard() {
    const users = await this.prisma.user.findMany({
      select: { id: true, name: true, _count: { select: { orders: true, reviews: true } } },
    });

    // Sum of order totals per user (single grouped query).
    const sums = await this.prisma.order.groupBy({
      by: ["userId"],
      _sum: { total: true },
    });
    const spendByUser = new Map(sums.map((s) => [s.userId, s._sum.total ?? 0]));

    const ranked = users
      .map((u) => {
        const orders = u._count.orders;
        const reviews = u._count.reviews;
        const spend = spendByUser.get(u.id) ?? 0;
        const xp = computeXp(orders, reviews, spend);
        return { name: maskName(u.name), xp, tier: tierFromXp(xp).name };
      })
      .sort((a, b) => b.xp - a.xp)
      .slice(0, 10);

    return ranked;
  }
}

// Mask a name to "First I." — first name plus the initial of the next word.
function maskName(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "Anonymous";
  const first = parts[0];
  const initial = parts[1]?.[0];
  return initial ? `${first} ${initial.toUpperCase()}.` : first;
}
