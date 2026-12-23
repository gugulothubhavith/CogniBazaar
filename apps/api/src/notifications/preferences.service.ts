import { Injectable, Logger } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import {
  type Channel,
  DEFAULT_PREFERENCES,
  type MessageClass,
  type Preferences,
  type Topic,
  decideSend,
} from "./preferences";

/**
 * Reads and enforces per-user notification preferences, and records what was
 * actually sent.
 *
 * Preferences used to live only in the browser, so the server sent everything
 * to everyone regardless. This is the layer that makes the switches mean
 * something.
 */
@Injectable()
export class PreferencesService {
  private readonly log = new Logger("Preferences");

  constructor(private readonly prisma: PrismaService) {}

  /** A user's preferences, falling back to defaults when they've never set any. */
  async forUser(userId: string): Promise<Preferences> {
    const row = await this.prisma.userPreference.findUnique({ where: { userId } });
    return row ? { ...DEFAULT_PREFERENCES, ...row } : { ...DEFAULT_PREFERENCES };
  }

  /** Upsert, so the first save creates the row. */
  async update(userId: string, patch: Partial<Preferences> & { locale?: string; currency?: string }) {
    const row = await this.prisma.userPreference.upsert({
      where: { userId },
      update: patch,
      create: { userId, ...patch },
    });
    return { ...DEFAULT_PREFERENCES, ...row };
  }

  /**
   * Should this message go out?
   *
   * Errs towards sending: if the preference row cannot be read, a transactional
   * message still goes. Losing an order confirmation to a database hiccup is
   * worse than one unwanted email.
   */
  async allows(
    userId: string | null,
    channel: Channel,
    messageClass: MessageClass,
    topic?: Topic,
  ): Promise<{ allowed: boolean; reason?: string }> {
    if (!userId) return { allowed: true };
    try {
      const preferences = await this.forUser(userId);
      const decision = decideSend({ channel, messageClass, topic, preferences });
      return decision.allowed ? { allowed: true } : { allowed: false, reason: decision.reason };
    } catch (err) {
      this.log.warn(`preference lookup failed for ${userId}: ${(err as Error).message}`);
      return { allowed: true };
    }
  }

  /**
   * Record an attempt.
   *
   * "Suppressed" is stored as its own status rather than as a failure: when a
   * support agent is asked "why didn't I get the email", *deliberately not
   * sent* and *tried and broke* are different answers.
   */
  async record(entry: {
    userId: string | null;
    channel: string;
    templateKey?: string | null;
    subject: string;
    status: "sent" | "suppressed" | "failed";
    reason?: string | null;
  }) {
    try {
      await this.prisma.notificationDelivery.create({
        data: {
          userId: entry.userId,
          channel: entry.channel,
          templateKey: entry.templateKey ?? null,
          subject: entry.subject.slice(0, 300),
          status: entry.status,
          reason: entry.reason?.slice(0, 300) ?? null,
        },
      });
    } catch (err) {
      // The log is diagnostic. Failing to write it must never fail the send.
      this.log.warn(`delivery log write failed: ${(err as Error).message}`);
    }
  }

  /** A user's own delivery history, for "did you actually email me?". */
  history(userId: string, take = 50) {
    return this.prisma.notificationDelivery.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: Math.min(Math.max(1, take), 200),
    });
  }

  /** Platform-wide delivery health, for the admin notifications page. */
  async health(days = 7) {
    const since = new Date(Date.now() - days * 86_400_000);
    const rows = await this.prisma.notificationDelivery.groupBy({
      by: ["channel", "status"],
      where: { createdAt: { gte: since } },
      _count: { _all: true },
    });

    const byChannel = new Map<string, { sent: number; suppressed: number; failed: number }>();
    for (const r of rows) {
      const entry = byChannel.get(r.channel) ?? { sent: 0, suppressed: 0, failed: 0 };
      if (r.status === "sent") entry.sent += r._count._all;
      else if (r.status === "suppressed") entry.suppressed += r._count._all;
      else entry.failed += r._count._all;
      byChannel.set(r.channel, entry);
    }

    return {
      days,
      channels: [...byChannel.entries()].map(([channel, counts]) => ({
        channel,
        ...counts,
        total: counts.sent + counts.suppressed + counts.failed,
        // Rate over *attempted* sends: counting suppressions as failures would
        // make a well-configured platform look broken.
        successRatePct:
          counts.sent + counts.failed === 0
            ? null
            : Math.round((counts.sent / (counts.sent + counts.failed)) * 1000) / 10,
      })),
    };
  }
}
