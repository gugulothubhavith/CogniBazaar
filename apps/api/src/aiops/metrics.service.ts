import { Injectable, type OnModuleInit } from "@nestjs/common";
import { collectDefaultMetrics, Counter, Gauge, Registry } from "prom-client";

// Prometheus-compatible metrics registry. Mounted at /metrics from main.ts via
// `app.get(MetricsService)`. Owns its own Registry plus default process metrics.
@Injectable()
export class MetricsService implements OnModuleInit {
  private readonly registry = new Registry();

  // ── Custom metrics ──
  private readonly httpRequests = new Counter({
    name: "http_requests_total",
    help: "Total HTTP requests",
    labelNames: ["method", "status_class"] as const,
    registers: [this.registry],
  });
  private readonly httpErrors = new Counter({
    name: "http_errors_total",
    help: "Total HTTP 5xx responses",
    registers: [this.registry],
  });
  private readonly agentHealth = new Gauge({
    name: "cb_agent_health",
    help: "Per-agent health score (0..100)",
    labelNames: ["agent"] as const,
    registers: [this.registry],
  });
  private readonly threatLevel = new Gauge({
    name: "cb_threat_level",
    help: "Live defense threat level (1..4)",
    registers: [this.registry],
  });
  private readonly blockedIps = new Gauge({
    name: "cb_blocked_ips",
    help: "Currently blocked IP count",
    registers: [this.registry],
  });
  private readonly documentsTotal = new Gauge({
    name: "cb_documents_total",
    help: "Documents by type",
    labelNames: ["type"] as const,
    registers: [this.registry],
  });
  private readonly ordersTotal = new Gauge({
    name: "cb_orders_total",
    help: "Total orders",
    registers: [this.registry],
  });
  private readonly emergencyMode = new Gauge({
    name: "cb_emergency_mode",
    help: "Emergency mode armed (1) or off (0)",
    registers: [this.registry],
  });

  // Cumulative request counters for a cheap error-rate read.
  private reqTotal = 0;
  private reqErrors = 0;

  onModuleInit(): void {
    collectDefaultMetrics({ register: this.registry });
  }

  /** Record a request; classifies status and bumps the error counter for 5xx. */
  incRequest(method: string, status: number): void {
    const statusClass = `${Math.floor(status / 100)}xx`;
    this.httpRequests.inc({ method, status_class: statusClass });
    this.reqTotal++;
    if (status >= 500) {
      this.httpErrors.inc();
      this.reqErrors++;
    }
  }

  /** Cumulative 5xx error rate as a percentage (0..100). */
  errorRatePct(): number {
    if (this.reqTotal === 0) return 0;
    return Math.round((this.reqErrors / this.reqTotal) * 10000) / 100;
  }

  setAgentHealth(agent: string, score: number): void {
    this.agentHealth.set({ agent }, score);
  }
  setThreatLevel(n: number): void {
    this.threatLevel.set(n);
  }
  setBlockedIps(n: number): void {
    this.blockedIps.set(n);
  }
  setDocuments(type: string, n: number): void {
    this.documentsTotal.set({ type }, n);
  }
  setOrders(n: number): void {
    this.ordersTotal.set(n);
  }
  setEmergency(on: boolean): void {
    this.emergencyMode.set(on ? 1 : 0);
  }

  /** Exposition-format payload for /metrics. */
  render(): Promise<string> {
    return this.registry.metrics();
  }

  get contentType(): string {
    return this.registry.contentType;
  }
}
