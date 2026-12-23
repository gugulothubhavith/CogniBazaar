import { PageHeader, QueryState } from "@/components/page";
import { Badge, Button, Card, Input, Select, StatePanel } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { ApiError, api } from "@/lib/api";
import { type ThreatPing, useSocStream } from "@/lib/realtime";
import type { AgentSnapshot, BlockedIpRow, LogEntry, SystemMetrics } from "@/lib/types";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Activity,
  AlertTriangle,
  Ban,
  Cpu,
  Database,
  FileText,
  Radio,
  Server,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Siren,
  Timer,
} from "lucide-react";
import { type FormEvent, type ReactNode, useState } from "react";

// ── Local helpers ──────────────────────────────────────────────────────────
type BadgeTone = "default" | "primary" | "accent" | "success" | "warning" | "destructive" | "muted";

const STATUS_TONE: Record<AgentSnapshot["status"], BadgeTone> = {
  healthy: "success",
  degraded: "warning",
  critical: "destructive",
};

const STATUS_BORDER: Record<AgentSnapshot["status"], string> = {
  healthy: "border-l-success",
  degraded: "border-l-warning",
  critical: "border-l-destructive",
};

function round(n: number, digits = 1): string {
  return n.toLocaleString("en-IN", { maximumFractionDigits: digits });
}

/** metrics values are number | string — guard before formatting. */
function fmtMetric(v: number | string): string {
  if (typeof v === "number") return round(v, 2);
  return v;
}

function fmtUptime(sec: number): string {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}

function shortTime(at: string | number): string {
  const d = typeof at === "number" ? new Date(at) : new Date(at);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleTimeString("en-IN", { hour12: false });
}

// Threat level → colour + label. The marketplace stays ONLINE at every level.
const LEVEL_META: Record<number, { tone: BadgeTone; ring: string; label: string }> = {
  1: { tone: "success", ring: "from-emerald-500/25 to-teal-500/10", label: "Normal — all clear" },
  2: {
    tone: "warning",
    ring: "from-amber-500/25 to-yellow-500/10",
    label: "Elevated — watching closely",
  },
  3: {
    tone: "warning",
    ring: "from-orange-500/30 to-amber-500/10",
    label: "High — active mitigation",
  },
  4: {
    tone: "destructive",
    ring: "from-rose-600/35 to-red-500/10",
    label: "Hardened — marketplace online",
  },
};

function levelMeta(level: number) {
  return LEVEL_META[Math.min(4, Math.max(1, level))] ?? LEVEL_META[1];
}

// ── Subcomponents ──────────────────────────────────────────────────────────
function Tile({
  label,
  value,
  sub,
  icon,
}: {
  label: string;
  value: string;
  sub?: string;
  icon: ReactNode;
}) {
  return (
    <Card className="p-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-semibold text-muted-foreground">{label}</p>
        <span className="text-muted-foreground [&_svg]:size-4">{icon}</span>
      </div>
      <p className="mt-1 font-display text-xl font-bold tracking-tight">{value}</p>
      {sub && <p className="mt-0.5 truncate text-[11px] text-muted-foreground">{sub}</p>}
    </Card>
  );
}

function AgentCard({ agent }: { agent: AgentSnapshot }) {
  const tone = STATUS_TONE[agent.status];
  const score = Math.max(0, Math.min(100, Math.round(agent.healthScore)));
  const barColor =
    agent.status === "healthy"
      ? "bg-success"
      : agent.status === "degraded"
        ? "bg-warning"
        : "bg-destructive";
  const metrics = Object.entries(agent.metrics).slice(0, 3);
  return (
    <Card className={`border-l-4 p-4 ${STATUS_BORDER[agent.status]}`}>
      <div className="flex items-start justify-between gap-2">
        <p className="min-w-0 truncate font-display text-sm font-bold">{agent.label}</p>
        <Badge tone={tone}>{agent.status}</Badge>
      </div>
      <div className="mt-2 flex items-end gap-2">
        <span className="font-display text-3xl font-bold leading-none tracking-tight">{score}</span>
        <span className="pb-0.5 text-[11px] text-muted-foreground">/ 100 health</span>
      </div>
      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-secondary">
        <div className={`h-full rounded-full ${barColor}`} style={{ width: `${score}%` }} />
      </div>
      <p className="mt-2.5 line-clamp-2 text-xs text-muted-foreground">{agent.summary}</p>
      {metrics.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {metrics.map(([k, v]) => (
            <span
              key={k}
              className="rounded-lg border border-border bg-background/40 px-2 py-1 text-[11px]"
            >
              <span className="text-muted-foreground">{k}</span>{" "}
              <span className="font-semibold">{fmtMetric(v)}</span>
            </span>
          ))}
        </div>
      )}
    </Card>
  );
}

// ── Page ───────────────────────────────────────────────────────────────────
export function SocPage() {
  const qc = useQueryClient();
  const toast = useToast();
  const stream = useSocStream();

  const onError = (e: unknown) =>
    toast.error(e instanceof ApiError ? e.message : "Action failed. Are you signed in as admin?");

  // Queries (REST fallbacks + non-streamed data).
  const agentsQ = useQuery({
    queryKey: ["soc-agents"],
    queryFn: () => api.aiopsAgents(),
    refetchInterval: 15000,
  });
  const systemQ = useQuery({
    queryKey: ["soc-system"],
    queryFn: () => api.aiopsSystem(),
    refetchInterval: 15000,
  });
  const overviewQ = useQuery({
    queryKey: ["soc-threat-overview"],
    queryFn: () => api.threatOverview(),
    refetchInterval: 10000,
  });
  const blockedQ = useQuery({
    queryKey: ["soc-threat-blocked"],
    queryFn: () => api.threatBlocked(),
    refetchInterval: 15000,
  });
  const incidentsQ = useQuery({
    queryKey: ["soc-threat-incidents", "open"],
    queryFn: () => api.threatIncidents("open"),
    refetchInterval: 12000,
  });
  const logsQ = useQuery({
    queryKey: ["soc-logs"],
    queryFn: () => api.aiopsLogs(100),
    refetchInterval: 5000,
  });

  // Prefer realtime data, fall back to REST.
  const agents: AgentSnapshot[] = stream.tick?.agents ?? agentsQ.data ?? [];
  const system: SystemMetrics | undefined = stream.tick?.system ?? systemQ.data;
  const overview = overviewQ.data;
  const threatLevel = overview?.state.threatLevel ?? 1;
  const emergency = overview?.state.emergencyMode ?? false;
  const meta = levelMeta(threatLevel);

  const invalidateThreats = () => {
    qc.invalidateQueries({ queryKey: ["soc-threat-overview"] });
    qc.invalidateQueries({ queryKey: ["soc-threat-blocked"] });
    qc.invalidateQueries({ queryKey: ["soc-threat-incidents", "open"] });
  };

  // Mutations.
  const simulateMut = useMutation({
    mutationFn: () => api.threatSimulate(),
    onSuccess: () => {
      toast.success("Simulated attack injected.");
      invalidateThreats();
    },
    onError,
  });
  const emergencyMut = useMutation({
    mutationFn: (on: boolean) => api.threatEmergency(on),
    onSuccess: (_res, on) => {
      toast.success(on ? "Emergency mode engaged." : "Emergency mode lifted.");
      invalidateThreats();
    },
    onError,
  });
  const levelMut = useMutation({
    mutationFn: (level: number) => api.threatLevel(level),
    onSuccess: () => {
      toast.success("Threat level updated.");
      invalidateThreats();
    },
    onError,
  });
  const blockMut = useMutation({
    mutationFn: (ip: string) => api.threatBlock(ip, "Manual block from SOC"),
    onSuccess: () => {
      toast.success("IP blocked.");
      setBlockIp("");
      invalidateThreats();
    },
    onError,
  });
  const unblockMut = useMutation({
    mutationFn: (ip: string) => api.threatUnblock(ip),
    onSuccess: () => {
      toast.success("IP unblocked.");
      invalidateThreats();
    },
    onError,
  });
  const resolveMut = useMutation({
    mutationFn: (id: string) => api.threatResolveIncident(id),
    onSuccess: () => {
      toast.success("Incident resolved.");
      invalidateThreats();
    },
    onError,
  });

  const [blockIp, setBlockIp] = useState("");
  const submitBlock = (e: FormEvent) => {
    e.preventDefault();
    const ip = blockIp.trim();
    if (ip) blockMut.mutate(ip);
  };

  // Merge live threat pings with overview.recentEvents into one feed (newest first).
  const recentEvents = overview?.recentEvents ?? [];
  const feed: ThreatPing[] = [
    ...stream.threats,
    ...recentEvents.map((e) => ({
      kind: e.kind,
      level: e.level,
      ip: e.ip ?? undefined,
      action: e.action,
      at: e.createdAt,
    })),
  ]
    .sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime())
    .slice(0, 40);

  const blocked: BlockedIpRow[] = blockedQ.data ?? overview?.blocked ?? [];
  const incidents = incidentsQ.data ?? [];

  return (
    <div>
      <PageHeader
        title="SOC · Command Center"
        description="Unified Security Operations, AIOPS agent health and live commerce ops — one real-time defensive cockpit. The marketplace stays online at every threat level."
        actions={
          <>
            {stream.connected ? (
              <Badge tone="success">
                <Radio className="size-3.5" /> Live
              </Badge>
            ) : (
              <Badge tone="muted">Reconnecting…</Badge>
            )}
            <Button
              variant="outline"
              size="sm"
              loading={simulateMut.isPending}
              onClick={() => simulateMut.mutate()}
            >
              <ShieldAlert /> Simulate attack
            </Button>
            <Button
              variant={emergency ? "destructive" : "secondary"}
              size="sm"
              loading={emergencyMut.isPending}
              onClick={() => emergencyMut.mutate(!emergency)}
            >
              <Siren /> {emergency ? "Disengage emergency" : "Emergency"}
            </Button>
          </>
        }
      />

      {/* ── Threat posture strip ── */}
      {/* No `overflow-hidden` here: it would clip the threat-level <Select>'s
          pop-out dropdown. The gradient background still clips to the rounded
          corners on its own, and `relative z-10` keeps the strip below the
          open dropdown's z-50 layer. */}
      <Card className={`relative z-10 mb-5 bg-gradient-to-br ${meta.ring} p-5`}>
        <div className="flex flex-wrap items-center gap-4">
          <div className="grid size-12 shrink-0 place-items-center rounded-xl bg-background/40 [&_svg]:size-6">
            {threatLevel >= 4 ? <ShieldAlert /> : threatLevel >= 2 ? <Shield /> : <ShieldCheck />}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="font-display text-lg font-bold">Threat level {threatLevel}</p>
              <Badge tone={meta.tone}>{meta.label}</Badge>
              {emergency && (
                <Badge tone="destructive">
                  <Siren className="size-3.5" /> Emergency mode
                </Badge>
              )}
            </div>
            <p className="mt-0.5 text-sm text-muted-foreground">
              {blocked.length.toLocaleString("en-IN")} IPs blocked ·{" "}
              {(overview?.openIncidents ?? incidents.length).toLocaleString("en-IN")} open incidents
              · storefront, checkout and APIs fully operational.
            </p>
          </div>
          <div className="w-44 shrink-0">
            <Select
              value={String(threatLevel)}
              disabled={levelMut.isPending}
              onChange={(e) => levelMut.mutate(Number(e.target.value))}
            >
              <option value="1">Level 1 · Normal</option>
              <option value="2">Level 2 · Elevated</option>
              <option value="3">Level 3 · High</option>
              <option value="4">Level 4 · Hardened</option>
            </Select>
          </div>
        </div>
      </Card>

      {/* ── System metrics row ── */}
      {system && (
        <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-5">
          <Tile
            label="CPU load"
            value={`${round(system.loadAvg1, 2)} / ${system.cpuCount}`}
            sub="1-min load avg / cores"
            icon={<Cpu />}
          />
          <Tile
            label="Memory"
            value={`${round(system.memUsedPct, 0)}%`}
            sub={`${round(system.rssMb, 0)} MB RSS`}
            icon={<Server />}
          />
          <Tile
            label="Storage"
            value={`${round(system.storage.dbFileMb, 1)} MB`}
            sub="database file"
            icon={<Database />}
          />
          <Tile
            label="Uptime"
            value={fmtUptime(system.uptimeSec)}
            sub="process"
            icon={<Activity />}
          />
          <Tile
            label="Event-loop lag"
            value={`${round(system.eventLoopLagMs, 1)} ms`}
            sub="responsiveness"
            icon={<Timer />}
          />
        </div>
      )}

      {/* ── Agent grid ── */}
      <h2 className="mb-2.5 font-display text-sm font-bold text-muted-foreground">AIOPS agents</h2>
      <QueryState isLoading={agentsQ.isLoading && agents.length === 0} error={agentsQ.error}>
        {agents.length === 0 ? (
          <StatePanel title="No agents reporting" icon={<Activity />} />
        ) : (
          <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-5">
            {agents.map((a) => (
              <AgentCard key={a.key} agent={a} />
            ))}
          </div>
        )}
      </QueryState>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* ── Threat feed ── */}
        <Card className="p-4">
          <h3 className="mb-3 flex items-center gap-2 font-display text-sm font-bold">
            <ShieldAlert className="size-4" /> Threat feed
          </h3>
          {feed.length === 0 ? (
            <StatePanel title="No active threats" icon={<ShieldCheck />}>
              Defences are quiet. Detections stream in here in real time.
            </StatePanel>
          ) : (
            <ul className="space-y-1.5">
              {feed.map((t, idx) => (
                <li
                  key={`${t.kind}-${t.at}-${idx}`}
                  className="flex items-center gap-3 rounded-xl border border-border bg-background/40 px-3 py-2"
                >
                  <Badge tone={levelMeta(t.level).tone}>L{t.level}</Badge>
                  <span className="min-w-0 flex-1 truncate text-sm">
                    <span className="font-semibold">{t.kind}</span>
                    {t.ip && <span className="text-muted-foreground"> · {t.ip}</span>}
                    <span className="text-muted-foreground"> → {t.action}</span>
                  </span>
                  <span className="shrink-0 font-mono text-[11px] text-muted-foreground">
                    {shortTime(t.at)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        {/* ── Incidents ── */}
        <Card className="p-4">
          <h3 className="mb-3 flex items-center gap-2 font-display text-sm font-bold">
            <AlertTriangle className="size-4" /> Open incidents
          </h3>
          <QueryState isLoading={incidentsQ.isLoading} error={incidentsQ.error}>
            {incidents.length === 0 ? (
              <StatePanel title="No open incidents" icon={<ShieldCheck />} />
            ) : (
              <ul className="space-y-2">
                {incidents.map((inc) => (
                  <li
                    key={inc.id}
                    className="flex items-start gap-3 rounded-xl border border-border bg-background/40 px-3 py-2.5"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <Badge tone={levelMeta(inc.level).tone}>L{inc.level}</Badge>
                        <p className="truncate font-semibold">{inc.title}</p>
                      </div>
                      <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">
                        {inc.summary}
                      </p>
                      <p className="mt-0.5 text-[11px] text-muted-foreground">
                        {inc.eventCount} events · opened {shortTime(inc.openedAt)}
                      </p>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      loading={resolveMut.isPending && resolveMut.variables === inc.id}
                      onClick={() => resolveMut.mutate(inc.id)}
                    >
                      Resolve
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </QueryState>
        </Card>
      </div>

      {/* ── Blocked IPs ── */}
      <Card className="mt-5 p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h3 className="flex items-center gap-2 font-display text-sm font-bold">
            <Ban className="size-4" /> Blocked IPs
          </h3>
          <form onSubmit={submitBlock} className="flex items-center gap-2">
            <Input
              value={blockIp}
              onChange={(e) => setBlockIp(e.target.value)}
              placeholder="10.0.0.1"
              className="h-9 w-44"
              aria-label="IP to block"
            />
            <Button type="submit" variant="destructive" size="sm" loading={blockMut.isPending}>
              <Ban /> Block
            </Button>
          </form>
        </div>
        <QueryState isLoading={blockedQ.isLoading} error={blockedQ.error}>
          {blocked.length === 0 ? (
            <StatePanel title="No blocked IPs" icon={<ShieldCheck />} />
          ) : (
            <div className="space-y-2">
              {blocked.map((b) => (
                <div
                  key={b.id}
                  className="flex items-center gap-3 rounded-xl border border-border bg-background/40 px-3 py-2"
                >
                  <Badge tone={levelMeta(b.level).tone}>L{b.level}</Badge>
                  <span className="min-w-0 flex-1 truncate text-sm">
                    <span className="font-mono font-semibold">{b.ip}</span>
                    <span className="text-muted-foreground"> · {b.reason}</span>
                    {b.region && <span className="text-muted-foreground"> · {b.region}</span>}
                  </span>
                  <span className="hidden shrink-0 text-[11px] text-muted-foreground sm:inline">
                    {b.source}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    loading={unblockMut.isPending && unblockMut.variables === b.ip}
                    onClick={() => unblockMut.mutate(b.ip)}
                  >
                    Unblock
                  </Button>
                </div>
              ))}
            </div>
          )}
        </QueryState>
      </Card>

      {/* ── Log stream ── */}
      <Card className="mt-5 p-4">
        <h3 className="mb-3 flex items-center gap-2 font-display text-sm font-bold">
          <FileText className="size-4" /> Live log stream
        </h3>
        <QueryState isLoading={logsQ.isLoading} error={logsQ.error}>
          <LogStream logs={logsQ.data ?? []} />
        </QueryState>
      </Card>
    </div>
  );
}

function LogStream({ logs }: { logs: LogEntry[] }) {
  if (logs.length === 0) {
    return <StatePanel title="No log entries" icon={<FileText />} />;
  }
  const levelColor: Record<LogEntry["level"], string> = {
    info: "text-muted-foreground",
    warn: "text-warning",
    error: "text-destructive",
  };
  return (
    <div className="max-h-80 overflow-auto rounded-xl border border-border bg-background/60 p-3 font-mono text-xs">
      {logs.map((l, idx) => (
        <div key={`${l.ts}-${idx}`} className="flex gap-2 py-0.5">
          <span className="shrink-0 text-muted-foreground/60">{shortTime(l.ts)}</span>
          <span className={`w-12 shrink-0 font-semibold uppercase ${levelColor[l.level]}`}>
            {l.level}
          </span>
          <span className="shrink-0 text-primary">{l.source}</span>
          <span className="min-w-0 flex-1 break-words text-foreground/90">{l.message}</span>
        </div>
      ))}
    </div>
  );
}
