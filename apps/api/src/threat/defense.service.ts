import { Injectable, Logger, type OnModuleInit } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";

// Tiered defense state holder. Keeps a hot in-memory mirror of the blocklist &
// global posture so the request hot-path never touches the DB. HARD RULE: this
// engine NEVER shuts down servers — it only flags, blocks individual IPs, and
// toggles a hardened emergency mode while the marketplace stays ONLINE.

type BlockOpts = { reason: string; level: number; source: "auto" | "manual"; region?: string; ttlMs?: number };

// Loopback / same-host addresses are NEVER blocked: in development the admin,
// storefront and the API all share 127.0.0.1, so auto-blocking a malicious probe
// must never lock the operator (or the dev stack) out of the platform. Extra
// trusted IPs/CIDRs can be added via THREAT_IP_ALLOWLIST (comma-separated).
const LOOPBACK = new Set(["127.0.0.1", "::1", "::ffff:127.0.0.1", "localhost", "unknown", ""]);
const ENV_ALLOWLIST = new Set(
  (process.env.THREAT_IP_ALLOWLIST ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean),
);

function isAllowlisted(ip: string): boolean {
  return LOOPBACK.has(ip) || ENV_ALLOWLIST.has(ip);
}

@Injectable()
export class DefenseService implements OnModuleInit {
  private readonly logger = new Logger("DefenseService");

  // Hot in-memory state for the request hot-path.
  private blocked = new Map<string, { reason: string; expiresAt: number | null }>();
  private state = { threatLevel: 1, emergencyMode: false };
  private hits = new Map<string, number[]>(); // ip -> request timestamps (sliding window)

  private static readonly WINDOW_MS = 10_000;
  private static readonly MAX_TS_PER_IP = 500;

  constructor(private readonly prisma: PrismaService) {}

  async onModuleInit() {
    try {
      const row = await this.prisma.defenseState.upsert({
        where: { id: "default" },
        update: {},
        create: { id: "default" },
      });
      this.state = { threatLevel: row.threatLevel, emergencyMode: row.emergencyMode };

      const now = Date.now();
      const rows = await this.prisma.blockedIp.findMany();
      for (const b of rows) {
        const exp = b.expiresAt ? b.expiresAt.getTime() : null;
        if (exp !== null && exp <= now) continue; // skip expired
        this.blocked.set(b.ip, { reason: b.reason, expiresAt: exp });
      }
      this.logger.log(`defense ready — level ${this.state.threatLevel}, ${this.blocked.size} blocked ip(s)`);
    } catch (err) {
      // Fail open — never block startup because the SOC store is unavailable.
      this.logger.warn(`defense init degraded: ${(err as Error).message}`);
    }
  }

  /** Hot-path blocklist check. Evicts on expiry. No DB call. */
  isBlocked(ip: string): boolean {
    if (isAllowlisted(ip)) return false; // never lock out loopback / trusted IPs
    const entry = this.blocked.get(ip);
    if (!entry) return false;
    if (entry.expiresAt !== null && entry.expiresAt <= Date.now()) {
      this.blocked.delete(ip);
      return false;
    }
    return true;
  }

  getState(): { threatLevel: number; emergencyMode: boolean } {
    return { ...this.state };
  }

  /** Record a request and return the count within the sliding window (DDoS heuristic). */
  recordHit(ip: string): number {
    const now = Date.now();
    const cutoff = now - DefenseService.WINDOW_MS;
    let arr = this.hits.get(ip);
    if (!arr) {
      arr = [];
      this.hits.set(ip, arr);
    }
    arr.push(now);
    // Drop stale timestamps from the front.
    let i = 0;
    while (i < arr.length && arr[i] < cutoff) i++;
    if (i > 0) arr.splice(0, i);
    // Bound memory per IP.
    if (arr.length > DefenseService.MAX_TS_PER_IP) arr.splice(0, arr.length - DefenseService.MAX_TS_PER_IP);
    return arr.length;
  }

  async block(ip: string, opts: BlockOpts): Promise<void> {
    // Refuse to block loopback / trusted IPs — detection is still logged upstream,
    // but the marketplace operator and local dev stack are never cut off.
    if (isAllowlisted(ip)) {
      this.logger.warn(`skipped block of allowlisted ip ${ip} (${opts.reason})`);
      return;
    }
    const now = Date.now();
    const expiresAt = opts.ttlMs ? new Date(now + opts.ttlMs) : null;
    this.blocked.set(ip, { reason: opts.reason, expiresAt: expiresAt ? expiresAt.getTime() : null });
    try {
      await this.prisma.blockedIp.upsert({
        where: { ip },
        update: { reason: opts.reason, level: opts.level, source: opts.source, region: opts.region ?? null, expiresAt },
        create: { ip, reason: opts.reason, level: opts.level, source: opts.source, region: opts.region ?? null, expiresAt },
      });
    } catch (err) {
      this.logger.warn(`persist block ${ip} failed: ${(err as Error).message}`);
    }
  }

  async unblock(ip: string): Promise<void> {
    this.blocked.delete(ip);
    try {
      await this.prisma.blockedIp.deleteMany({ where: { ip } });
    } catch (err) {
      this.logger.warn(`persist unblock ${ip} failed: ${(err as Error).message}`);
    }
  }

  async setThreatLevel(level: number, note?: string): Promise<void> {
    const clamped = Math.max(1, Math.min(4, Math.trunc(level)));
    this.state.threatLevel = clamped;
    try {
      await this.prisma.defenseState.upsert({
        where: { id: "default" },
        update: { threatLevel: clamped, note: note ?? undefined },
        create: { id: "default", threatLevel: clamped, note: note ?? "" },
      });
    } catch (err) {
      this.logger.warn(`persist threat level failed: ${(err as Error).message}`);
    }
  }

  async setEmergencyMode(on: boolean, note?: string): Promise<void> {
    // Emergency HARDENS behavior; it never stops the app. Level rides up to 4
    // when armed and resets to 1 when stood down.
    this.state.emergencyMode = on;
    this.state.threatLevel = on ? Math.max(this.state.threatLevel, 4) : 1;
    try {
      await this.prisma.defenseState.upsert({
        where: { id: "default" },
        update: { emergencyMode: on, threatLevel: this.state.threatLevel, note: note ?? undefined },
        create: { id: "default", emergencyMode: on, threatLevel: this.state.threatLevel, note: note ?? "" },
      });
    } catch (err) {
      this.logger.warn(`persist emergency mode failed: ${(err as Error).message}`);
    }
  }

  listBlocked() {
    return this.prisma.blockedIp.findMany({ orderBy: { createdAt: "desc" } });
  }
}
