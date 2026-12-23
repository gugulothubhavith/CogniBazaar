import { Injectable, Logger, type OnModuleDestroy, type OnModuleInit } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import { RealtimeGateway } from "../realtime/realtime.gateway";
import { DefenseService } from "../threat/defense.service";
import type { FrontendErrorDto } from "./dto";
import { LogService } from "./log.service";
import { MetricsService } from "./metrics.service";
import { SystemService } from "./system.service";

export type AgentStatus = "healthy" | "degraded" | "critical";
export interface AgentSnapshot {
  key: string;
  label: string;
  status: AgentStatus;
  healthScore: number;
  metrics: Record<string, number | string>;
  summary: string;
  updatedAt: number;
}

const DAY = 24 * 60 * 60 * 1000;
const HOUR = 60 * 60 * 1000;
const clamp = (n: number): number => Math.max(0, Math.min(100, Math.round(n)));
const statusFor = (score: number): AgentStatus => (score >= 80 ? "healthy" : score >= 50 ? "degraded" : "critical");

// AI Operations Center — 10 monitoring agents computing real metrics from the
// running app + DB. Persists reports, updates Prometheus gauges, and broadcasts
// live snapshots. Every probe is failure-isolated so the interval never crashes.
@Injectable()
export class AgentsService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger("AgentsService");
  private timer: ReturnType<typeof setInterval> | null = null;
  private cache: AgentSnapshot[] = [];
  private readonly history = new Map<string, Array<{ ts: number; score: number }>>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly realtime: RealtimeGateway,
    private readonly defense: DefenseService,
    private readonly metrics: MetricsService,
    private readonly system: SystemService,
    private readonly logs: LogService,
  ) {}

  async onModuleInit(): Promise<void> {
    await this.tick().catch((err) => this.logger.warn(`initial tick failed: ${(err as Error).message}`));
    this.timer = setInterval(() => {
      void this.tick();
    }, 15000);
  }

  onModuleDestroy(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  // ── Public surface (controller) ──

  async getAgents(): Promise<AgentSnapshot[]> {
    if (this.cache.length === 0) this.cache = await this.computeAll();
    return this.cache;
  }

  getHistory(key: string): Array<{ ts: number; score: number }> {
    return this.history.get(key) ?? [];
  }

  getSystem() {
    return this.system.getSystem();
  }

  async recordFrontendError(dto: FrontendErrorDto): Promise<{ ok: true }> {
    const app = dto.app ?? "web";
    const kind = dto.kind ?? "js_error";
    try {
      await this.prisma.frontendError.create({
        data: {
          app,
          kind,
          message: dto.message,
          url: dto.url ?? null,
          meta: JSON.stringify(dto.meta ?? {}),
        },
      });
    } catch (err) {
      this.logger.warn(`frontend error persist failed: ${(err as Error).message}`);
    }
    this.logs.push("error", "frontend", `[${app}] ${kind}: ${dto.message}`);
    return { ok: true };
  }

  async getSeries(agent?: string, take = 60): Promise<Array<{ ts: number; score: number; status: string }>> {
    const rows = await this.prisma.agentReport.findMany({
      where: agent ? { agent } : undefined,
      orderBy: { createdAt: "desc" },
      take,
    });
    return rows.map((r) => ({ ts: r.createdAt.getTime(), score: r.healthScore, status: r.status }));
  }

  logs_(take = 100, level?: "info" | "warn" | "error") {
    return this.logs.recent(take, level);
  }

  // ── Core loop ──

  async computeAll(): Promise<AgentSnapshot[]> {
    return Promise.all([
      this.systemHealth(),
      this.databaseGuardian(),
      this.frontendObserver(),
      this.securityDefender(),
      this.cyberAttackDetector(),
      this.paymentGuardian(),
      this.fraudIntelligence(),
      this.marketplaceHealth(),
      this.logAnalyzer(),
      this.backupGuardian(),
    ]);
  }

  async tick(): Promise<void> {
    try {
      const agents = await this.computeAll();
      this.cache = agents;

      // Persist one report per agent.
      await Promise.all(
        agents.map((a) =>
          this.prisma.agentReport
            .create({
              data: {
                agent: a.key,
                status: a.status,
                healthScore: a.healthScore,
                metrics: JSON.stringify(a.metrics),
                summary: a.summary,
              },
            })
            .catch((err) => this.logger.warn(`persist ${a.key} failed: ${(err as Error).message}`)),
        ),
      );

      // Update Prometheus gauges + history.
      for (const a of agents) {
        this.metrics.setAgentHealth(a.key, a.healthScore);
        const h = this.history.get(a.key) ?? [];
        h.push({ ts: a.updatedAt, score: a.healthScore });
        if (h.length > 50) h.splice(0, h.length - 50);
        this.history.set(a.key, h);
      }

      const def = this.defense.getState();
      this.metrics.setThreatLevel(def.threatLevel);
      this.metrics.setEmergency(def.emergencyMode);
      const [blocked, orders] = await Promise.all([
        this.prisma.blockedIp.count().catch(() => 0),
        this.prisma.order.count().catch(() => 0),
      ]);
      this.metrics.setBlockedIps(blocked);
      this.metrics.setOrders(orders);

      const at = Date.now();
      this.logs.info("aiops", `tick ok — ${agents.length} agents computed`);
      this.realtime.toAdmins("soc:tick", { agents, system: this.system.getSystem(), at });
    } catch (err) {
      this.logs.error("aiops", `tick failed: ${(err as Error).message}`);
      this.logger.error(`tick failed: ${(err as Error).message}`);
    }
  }

  // ── Agent computations (each failure-isolated) ──

  private snapshot(
    key: string,
    label: string,
    score: number,
    metrics: Record<string, number | string>,
    summary: string,
  ): AgentSnapshot {
    const s = clamp(score);
    return { key, label, status: statusFor(s), healthScore: s, metrics, summary, updatedAt: Date.now() };
  }

  private failed(key: string, label: string): AgentSnapshot {
    return { key, label, status: "critical", healthScore: 0, metrics: {}, summary: "probe failed", updatedAt: Date.now() };
  }

  private async systemHealth(): Promise<AgentSnapshot> {
    try {
      const sys = this.system.getSystem();
      const errRate = this.metrics.errorRatePct();
      let score = 100;
      if (sys.memUsedPct > 75) score -= (sys.memUsedPct - 75) * 1.5;
      if (sys.loadAvg1 > sys.cpuCount) score -= (sys.loadAvg1 - sys.cpuCount) * 10;
      score -= errRate * 2;
      if (sys.eventLoopLagMs > 50) score -= (sys.eventLoopLagMs - 50) / 5;
      return this.snapshot(
        "system_health",
        "System Health",
        score,
        {
          uptimeSec: sys.uptimeSec,
          rssMb: sys.rssMb,
          heapUsedMb: sys.heapUsedMb,
          loadAvg1: sys.loadAvg1,
          cpuCount: sys.cpuCount,
          memUsedPct: sys.memUsedPct,
          eventLoopLagMs: sys.eventLoopLagMs,
          httpErrorRate: errRate,
        },
        `${sys.memUsedPct}% mem · load ${sys.loadAvg1} · ${errRate}% errors`,
      );
    } catch {
      return this.failed("system_health", "System Health");
    }
  }

  private async databaseGuardian(): Promise<AgentSnapshot> {
    try {
      const start = Date.now();
      let ok = 1;
      try {
        await this.prisma.$queryRawUnsafe("SELECT 1");
      } catch {
        ok = 0;
      }
      const latencyMs = Date.now() - start;
      const [users, products, orders] = await Promise.all([
        this.prisma.user.count().catch(() => 0),
        this.prisma.product.count().catch(() => 0),
        this.prisma.order.count().catch(() => 0),
      ]);
      let score = 100;
      if (ok === 0) score = 0;
      else if (latencyMs > 50) score -= (latencyMs - 50) / 2;
      return this.snapshot(
        "database_guardian",
        "Database Guardian",
        score,
        { latencyMs, connectionOk: ok, users, products, orders },
        ok ? `SELECT 1 in ${latencyMs}ms · ${users}u/${products}p/${orders}o` : "db probe failed",
      );
    } catch {
      return this.failed("database_guardian", "Database Guardian");
    }
  }

  private async frontendObserver(): Promise<AgentSnapshot> {
    try {
      const now = Date.now();
      const h1 = new Date(now - HOUR);
      const h24 = new Date(now - DAY);
      const [webH1, adminH1, webH24, adminH24] = await Promise.all([
        this.prisma.frontendError.count({ where: { app: "web", createdAt: { gte: h1 } } }).catch(() => 0),
        this.prisma.frontendError.count({ where: { app: "admin", createdAt: { gte: h1 } } }).catch(() => 0),
        this.prisma.frontendError.count({ where: { app: "web", createdAt: { gte: h24 } } }).catch(() => 0),
        this.prisma.frontendError.count({ where: { app: "admin", createdAt: { gte: h24 } } }).catch(() => 0),
      ]);
      const last1h = webH1 + adminH1;
      const score = 100 - last1h * 5;
      return this.snapshot(
        "frontend_observer",
        "Frontend Observer",
        score,
        { webErrors1h: webH1, adminErrors1h: adminH1, webErrors24h: webH24, adminErrors24h: adminH24 },
        `${last1h} errors in last hour · ${webH24 + adminH24} in 24h`,
      );
    } catch {
      return this.failed("frontend_observer", "Frontend Observer");
    }
  }

  private async securityDefender(): Promise<AgentSnapshot> {
    try {
      const since = new Date(Date.now() - DAY);
      const [failed, highRisk, twoFa, devices] = await Promise.all([
        this.prisma.loginEvent.count({ where: { success: false, createdAt: { gte: since } } }).catch(() => 0),
        this.prisma.loginEvent.count({ where: { riskScore: { gt: 50 }, createdAt: { gte: since } } }).catch(() => 0),
        this.prisma.loginEvent.count({ where: { method: "2fa", createdAt: { gte: since } } }).catch(() => 0),
        this.prisma.device.count().catch(() => 0),
      ]);
      const score = 100 - failed * 2 - highRisk * 5;
      return this.snapshot(
        "security_defender",
        "Security Defender",
        score,
        { failedLogins24h: failed, highRiskLogins24h: highRisk, twoFaLogins24h: twoFa, devices },
        `${failed} failed · ${highRisk} high-risk logins (24h)`,
      );
    } catch {
      return this.failed("security_defender", "Security Defender");
    }
  }

  private async cyberAttackDetector(): Promise<AgentSnapshot> {
    try {
      const state = this.defense.getState();
      const since = new Date(Date.now() - DAY);
      const [l1, l2, l3, l4, blocked] = await Promise.all([
        this.prisma.threatEvent.count({ where: { level: 1, createdAt: { gte: since } } }).catch(() => 0),
        this.prisma.threatEvent.count({ where: { level: 2, createdAt: { gte: since } } }).catch(() => 0),
        this.prisma.threatEvent.count({ where: { level: 3, createdAt: { gte: since } } }).catch(() => 0),
        this.prisma.threatEvent.count({ where: { level: 4, createdAt: { gte: since } } }).catch(() => 0),
        this.prisma.blockedIp.count().catch(() => 0),
      ]);
      // Status derives from live posture, not score thresholds.
      let status: AgentStatus = state.threatLevel <= 1 ? "healthy" : state.threatLevel === 2 ? "degraded" : "critical";
      if (state.emergencyMode) status = "critical";
      const score = status === "healthy" ? 100 : status === "degraded" ? 65 : 30;
      return {
        key: "cyber_attack_detector",
        label: "Cyber Attack Detector",
        status,
        healthScore: score,
        metrics: {
          threatLevel: state.threatLevel,
          emergencyMode: state.emergencyMode ? 1 : 0,
          events24hL1: l1,
          events24hL2: l2,
          events24hL3: l3,
          events24hL4: l4,
          blockedIps: blocked,
        },
        summary: `level ${state.threatLevel}${state.emergencyMode ? " · EMERGENCY" : ""} · ${blocked} blocked`,
        updatedAt: Date.now(),
      };
    } catch {
      return this.failed("cyber_attack_detector", "Cyber Attack Detector");
    }
  }

  private async paymentGuardian(): Promise<AgentSnapshot> {
    try {
      const [paid, failed, created, subPaid, subFailed] = await Promise.all([
        this.prisma.paymentIntent.count({ where: { status: "paid" } }).catch(() => 0),
        this.prisma.paymentIntent.count({ where: { status: "failed" } }).catch(() => 0),
        this.prisma.paymentIntent.count({ where: { status: "created" } }).catch(() => 0),
        this.prisma.subscriptionPayment.count({ where: { status: "paid" } }).catch(() => 0),
        this.prisma.subscriptionPayment.count({ where: { status: "failed" } }).catch(() => 0),
      ]);
      const totalAttempts = paid + failed;
      const failureRate = totalAttempts > 0 ? Math.round((failed / totalAttempts) * 10000) / 100 : 0;
      const score = 100 - failureRate;
      return this.snapshot(
        "payment_guardian",
        "Payment Guardian",
        score,
        { paid, failed, created, subPaid, subFailed, failureRatePct: failureRate },
        `${paid} paid · ${failed} failed · ${failureRate}% failure`,
      );
    } catch {
      return this.failed("payment_guardian", "Payment Guardian");
    }
  }

  private async fraudIntelligence(): Promise<AgentSnapshot> {
    try {
      const since = new Date(Date.now() - DAY);
      const [highRisk, flaggedReviews, totalOrders, cancelled, coupon] = await Promise.all([
        this.prisma.loginEvent.count({ where: { riskScore: { gt: 50 }, createdAt: { gte: since } } }).catch(() => 0),
        this.prisma.review.count({ where: { flagged: true } }).catch(() => 0),
        this.prisma.order.count().catch(() => 0),
        this.prisma.order.count({ where: { status: "cancelled" } }).catch(() => 0),
        this.prisma.order.count({ where: { couponDiscountAmt: { gt: 0 } } }).catch(() => 0),
      ]);
      const cancelRatio = totalOrders > 0 ? Math.round((cancelled / totalOrders) * 10000) / 100 : 0;
      const couponRatio = totalOrders > 0 ? Math.round((coupon / totalOrders) * 10000) / 100 : 0;
      const score = 100 - highRisk * 5 - flaggedReviews * 3 - cancelRatio;
      return this.snapshot(
        "fraud_intelligence",
        "Fraud Intelligence",
        score,
        {
          highRiskLogins24h: highRisk,
          flaggedReviews,
          cancelledOrders: cancelled,
          cancelRatioPct: cancelRatio,
          couponOrderRatioPct: couponRatio,
        },
        `${highRisk} high-risk · ${flaggedReviews} flagged · ${cancelRatio}% cancelled`,
      );
    } catch {
      return this.failed("fraud_intelligence", "Fraud Intelligence");
    }
  }

  private async marketplaceHealth(): Promise<AgentSnapshot> {
    try {
      const dayStart = new Date(Date.now() - DAY);
      const [todayOrders, delivered, outOfStock, lowStock, pendingSellers, openComplaints] = await Promise.all([
        this.prisma.order.count({ where: { createdAt: { gte: dayStart } } }).catch(() => 0),
        this.prisma.order.count({ where: { status: "delivered" } }).catch(() => 0),
        this.prisma.product.count({ where: { inStock: false } }).catch(() => 0),
        this.prisma.product.count({ where: { stock: { lt: 5 } } }).catch(() => 0),
        this.prisma.seller.count({ where: { status: "pending" } }).catch(() => 0),
        this.prisma.complaint.count({ where: { status: "open" } }).catch(() => 0),
      ]);
      const score = 100 - outOfStock * 2 - pendingSellers * 3 - openComplaints * 2;
      return this.snapshot(
        "marketplace_health",
        "Marketplace Health",
        score,
        {
          ordersToday: todayOrders,
          delivered,
          outOfStock,
          lowStock,
          pendingSellers,
          openComplaints,
        },
        `${todayOrders} orders today · ${outOfStock} OOS · ${pendingSellers} pending sellers`,
      );
    } catch {
      return this.failed("marketplace_health", "Marketplace Health");
    }
  }

  private async logAnalyzer(): Promise<AgentSnapshot> {
    try {
      const s = this.logs.stats();
      const errRate = s.total > 0 ? Math.round((s.errors / s.total) * 10000) / 100 : 0;
      const score = 100 - errRate * 1.5 - s.warns;
      return this.snapshot(
        "log_analyzer",
        "Log Analyzer",
        score,
        { buffered: s.total, errors: s.errors, warns: s.warns, errorRatePct: errRate, lastRca: s.lastRca || "none" },
        `${s.total} buffered · ${s.errors} errors · RCA: ${s.lastRca || "none"}`,
      );
    } catch {
      return this.failed("log_analyzer", "Log Analyzer");
    }
  }

  private async backupGuardian(): Promise<AgentSnapshot> {
    try {
      const [latest, completeCount] = await Promise.all([
        this.prisma.dbBackup.findFirst({ orderBy: { createdAt: "desc" } }).catch(() => null),
        this.prisma.dbBackup.count({ where: { status: "complete" } }).catch(() => 0),
      ]);
      const hoursSinceBackup = latest ? Math.round(((Date.now() - latest.createdAt.getTime()) / HOUR) * 10) / 10 : 9999;
      const recoveryReady = hoursSinceBackup <= 24;
      let score = 100;
      if (!latest) score = 0;
      else if (hoursSinceBackup > 24) score -= (hoursSinceBackup - 24) * 2;
      return this.snapshot(
        "backup_guardian",
        "Backup Guardian",
        score,
        { hoursSinceBackup, completeCount, recoveryReady: recoveryReady ? 1 : 0 },
        latest ? `last backup ${hoursSinceBackup}h ago · ${recoveryReady ? "recovery ready" : "STALE"}` : "no backups",
      );
    } catch {
      return this.failed("backup_guardian", "Backup Guardian");
    }
  }
}
