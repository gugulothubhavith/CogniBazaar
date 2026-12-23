import { Injectable, Logger } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import { RealtimeGateway } from "../realtime/realtime.gateway";
import { DefenseService } from "./defense.service";

// Core threat ingest + SOC query/command surface. Translates raw attack signals
// into tiered Level 1..4 responses. HARD RULE: no response ever shuts the app
// down — the harshest tier (L4) only blocks the offending IP and HARDENS the
// marketplace via emergency mode while everything stays ONLINE.

type Signal = {
  kind: string;
  ip?: string;
  path?: string;
  userAgent?: string;
  detail?: Record<string, unknown>;
  suggestedLevel?: number;
};

const HUMAN_TITLES: Record<string, string> = {
  sqli: "Suspected SQL injection wave",
  xss: "Suspected XSS attack wave",
  path_traversal: "Suspected path-traversal probing",
  ddos: "Suspected DDoS / volumetric flood",
  bot: "Suspected bot / scraper activity",
  api_abuse: "Suspected API abuse",
  brute_force: "Suspected brute-force login attack",
  credential_stuffing: "Suspected credential-stuffing attack",
  fraud: "Suspected fraudulent activity",
};

@Injectable()
export class ThreatService {
  private readonly logger = new Logger("ThreatService");

  constructor(
    private readonly prisma: PrismaService,
    private readonly defense: DefenseService,
    private readonly realtime: RealtimeGateway,
  ) {}

  /** Classify a raw signal into a severity tier 1..4. */
  private classify(kind: string, suggestedLevel?: number): number {
    switch (kind) {
      case "ddos":
        return 4;
      case "sqli":
      case "xss":
      case "path_traversal":
        return 3;
      case "bot":
      case "api_abuse":
      case "brute_force":
      case "credential_stuffing":
        return 2;
      case "fraud":
        return 1;
      default:
        return Math.max(1, Math.min(4, suggestedLevel ?? 1));
    }
  }

  /**
   * CORE: ingest one attack signal, decide & apply a tiered action, persist the
   * event + incident, and broadcast to the SOC. Resilient — a logging failure
   * never propagates into the request path.
   */
  async ingest(signal: Signal): Promise<{ action: string; level: number; blocked: boolean }> {
    const level = this.classify(signal.kind, signal.suggestedLevel);
    const ip = signal.ip;
    let action = "logged";
    let blocked = false;

    try {
      if (level >= 4) {
        // L4 — emergency: block the IP for 60m AND harden the marketplace.
        // It STAYS ONLINE; we never call process.exit / never stop servers.
        if (ip && ip !== "unknown") {
          await this.defense.block(ip, { reason: `auto:${signal.kind}`, level: 4, source: "auto", ttlMs: 60 * 60_000 });
          blocked = true;
        }
        await this.defense.setEmergencyMode(true, `auto-armed by ${signal.kind}`);
        action = "emergency";
      } else if (level === 3) {
        // L3 — block the offending IP for 30m.
        if (ip && ip !== "unknown") {
          await this.defense.block(ip, { reason: `auto:${signal.kind}`, level: 3, source: "auto", ttlMs: 30 * 60_000 });
          blocked = true;
        }
        action = "blocked";
      } else if (level === 2) {
        // L2 — rate-limit; escalate to a 10m block if this IP keeps reoffending.
        action = "rate_limited";
        if (ip && ip !== "unknown") {
          const since = new Date(Date.now() - 5 * 60_000);
          const recent = await this.prisma.threatEvent
            .count({ where: { ip, level: { gte: 2 }, createdAt: { gte: since } } })
            .catch(() => 0);
          if (recent >= 3) {
            await this.defense.block(ip, { reason: `auto:${signal.kind}:repeat`, level: 2, source: "auto", ttlMs: 10 * 60_000 });
            blocked = true;
            action = "blocked";
          }
        }
      } else {
        action = "logged";
      }
    } catch (err) {
      this.logger.warn(`ingest action failed (${signal.kind}): ${(err as Error).message}`);
    }

    // Persist event + incident. Best-effort — never throw into the caller.
    let incidentId: string | null = null;
    try {
      incidentId = await this.recordIncident(signal.kind, level, ip, action);
      await this.prisma.threatEvent.create({
        data: {
          kind: signal.kind,
          level,
          ip: ip ?? null,
          path: signal.path ?? null,
          userAgent: signal.userAgent ?? null,
          detail: JSON.stringify(signal.detail ?? {}),
          action,
          incidentId,
        },
      });
    } catch (err) {
      this.logger.warn(`persist event failed (${signal.kind}): ${(err as Error).message}`);
    }

    // Raise the global posture if this event outranks the current level. Only L4
    // arms emergency mode (handled above); lower tiers just bump the level.
    try {
      const cur = this.defense.getState();
      if (level < 4 && level > cur.threatLevel) await this.defense.setThreatLevel(level, `auto:${signal.kind}`);
    } catch (err) {
      this.logger.warn(`raise level failed: ${(err as Error).message}`);
    }

    // Broadcast to the live SOC dashboard.
    try {
      this.realtime.toAdmins("soc:threat", { kind: signal.kind, level, ip: ip ?? null, action, at: new Date().toISOString() });
    } catch {
      /* realtime is best-effort */
    }

    return { action, level, blocked };
  }

  /**
   * Find an open incident with the same kind+level in the last 30m and append to
   * it, else open a new one. Returns the incident id (or null on failure).
   */
  private async recordIncident(kind: string, level: number, ip: string | undefined, action: string): Promise<string | null> {
    try {
      const since = new Date(Date.now() - 30 * 60_000);
      const open = await this.prisma.securityIncident.findFirst({
        where: { status: "open", level, summary: kind, openedAt: { gte: since } },
        orderBy: { openedAt: "desc" },
      });

      if (open) {
        const ips = this.parseJsonArray(open.blockedIps);
        const actions = this.parseJsonArray(open.actions);
        if (ip && ip !== "unknown" && !ips.includes(ip)) ips.push(ip);
        if (!actions.includes(action)) actions.push(action);
        const updated = await this.prisma.securityIncident.update({
          where: { id: open.id },
          data: { eventCount: { increment: 1 }, blockedIps: JSON.stringify(ips), actions: JSON.stringify(actions) },
        });
        this.broadcastIncident(updated.id, updated.title, updated.level, updated.status, updated.eventCount);
        return open.id;
      }

      const created = await this.prisma.securityIncident.create({
        data: {
          title: HUMAN_TITLES[kind] ?? `Suspected ${kind} activity`,
          level,
          status: "open",
          summary: kind, // used as the kind key for grouping
          eventCount: 1,
          blockedIps: JSON.stringify(ip && ip !== "unknown" ? [ip] : []),
          actions: JSON.stringify([action]),
        },
      });
      this.broadcastIncident(created.id, created.title, created.level, created.status, created.eventCount);
      return created.id;
    } catch (err) {
      this.logger.warn(`incident upsert failed (${kind}): ${(err as Error).message}`);
      return null;
    }
  }

  private broadcastIncident(id: string, title: string, level: number, status: string, eventCount: number) {
    try {
      this.realtime.toAdmins("soc:incident", { id, title, level, status, eventCount, at: new Date().toISOString() });
    } catch {
      /* best-effort */
    }
  }

  private parseJsonArray(raw: string): string[] {
    try {
      const parsed: unknown = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === "string") : [];
    } catch {
      return [];
    }
  }

  // ---- Admin query/command surface ----

  listEvents(take = 100, kind?: string, level?: number) {
    return this.prisma.threatEvent.findMany({
      where: { ...(kind ? { kind } : {}), ...(typeof level === "number" ? { level } : {}) },
      orderBy: { createdAt: "desc" },
      take,
    });
  }

  listIncidents(take = 50, status?: string) {
    return this.prisma.securityIncident.findMany({
      where: status ? { status } : {},
      orderBy: { openedAt: "desc" },
      take,
    });
  }

  async getOverview() {
    const since = new Date(Date.now() - 24 * 60 * 60_000);
    const [blockedCount, openIncidents, events24h, recentEvents, blocked] = await Promise.all([
      this.prisma.blockedIp.count(),
      this.prisma.securityIncident.count({ where: { status: "open" } }),
      this.prisma.threatEvent.groupBy({ by: ["kind"], where: { createdAt: { gte: since } }, _count: { _all: true } }),
      this.prisma.threatEvent.findMany({ orderBy: { createdAt: "desc" }, take: 10 }),
      this.defense.listBlocked(),
    ]);

    return {
      state: this.defense.getState(),
      blockedCount,
      openIncidents,
      events24h: events24h.map((g) => ({ kind: g.kind, count: g._count._all })),
      recentEvents,
      blocked,
    };
  }

  async resolveIncident(id: string) {
    return this.prisma.securityIncident.update({
      where: { id },
      data: { status: "resolved", resolvedAt: new Date() },
    });
  }

  async manualBlock(ip: string, reason?: string) {
    await this.defense.block(ip, { reason: reason ?? "manual block", level: 3, source: "manual" });
    return { ip, blocked: true };
  }

  async manualUnblock(ip: string) {
    await this.defense.unblock(ip);
    return { ip, blocked: false };
  }

  async setEmergency(on: boolean, note?: string) {
    await this.defense.setEmergencyMode(on, note);
    return this.defense.getState();
  }

  async setLevel(level: number, note?: string) {
    await this.defense.setThreatLevel(level, note);
    return this.defense.getState();
  }
}
