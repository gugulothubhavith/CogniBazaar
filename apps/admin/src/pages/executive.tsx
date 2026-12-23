import { PageHeader, QueryState } from "@/components/page";
import { Badge, Button, Card, StatePanel } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { ApiError, api } from "@/lib/api";
import type { ActivityItem, ExecutiveOverview, RevenuePoint } from "@/lib/types";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Activity,
  Eraser,
  ClipboardList,
  Megaphone,
  type LucideIcon,
  ShoppingBag,
  UserPlus,
} from "lucide-react";

type BadgeTone = "default" | "primary" | "accent" | "success" | "warning" | "destructive" | "muted";

const inr = (n: number) => `₹${n.toLocaleString("en-IN")}`;

function KpiTile({ label, value }: { label: string; value: string }) {
  return (
    // min-w-0 + truncate so a large figure cannot widen the grid track or run
    // past the tile's edge on a narrow screen.
    <Card className="min-w-0 overflow-hidden bg-gradient-to-br from-violet-500/20 via-fuchsia-500/10 to-transparent p-5">
      <p
        className="truncate text-xs font-semibold uppercase tracking-wide text-muted-foreground"
        title={label}
      >
        {label}
      </p>
      <p
        title={value}
        className="mt-2 truncate font-display text-xl font-bold tracking-tight tabular-nums sm:text-2xl lg:text-3xl"
      >
        {value}
      </p>
    </Card>
  );
}

function StatTile({
  label,
  value,
  tone = "default",
}: {
  label: string;
  value: number;
  tone?: BadgeTone;
}) {
  const accent =
    tone === "destructive" && value > 0
      ? "text-destructive"
      : tone === "warning" && value > 0
        ? "text-warning"
        : "text-foreground";
  return (
    <Card className="p-4">
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <p className={`mt-1 font-display text-xl font-bold ${accent}`}>{value.toLocaleString("en-IN")}</p>
    </Card>
  );
}

function TopList({
  title,
  rows,
}: {
  title: string;
  rows: { label: string; value: string }[];
}) {
  return (
    <Card className="p-4">
      <h3 className="mb-3 font-display text-sm font-bold">{title}</h3>
      {rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">No data yet.</p>
      ) : (
        <ul className="space-y-2">
          {rows.map((r, idx) => (
            <li key={`${r.label}-${idx}`} className="flex items-center justify-between gap-3 text-sm">
              <span className="min-w-0 flex-1 truncate text-muted-foreground">{r.label}</span>
              <span className="shrink-0 font-semibold">{r.value}</span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

const ACTIVITY_ICONS: Record<string, LucideIcon> = {
  order: ShoppingBag,
  user: UserPlus,
  complaint: ClipboardList,
  audit: Activity,
  campaign: Megaphone,
};

function healthTone(status: string): BadgeTone {
  const s = status.toLowerCase();
  if (s.includes("ok") || s.includes("up") || s.includes("healthy") || s.includes("online")) return "success";
  if (s.includes("degraded") || s.includes("warn")) return "warning";
  return "destructive";
}

function RevenueBars({ points }: { points: RevenuePoint[] }) {
  if (points.length === 0) {
    return <p className="text-sm text-muted-foreground">No revenue data.</p>;
  }
  const values = points.map((p) => p.revenue);
  const max = Math.max(...values, 1);
  const min = Math.min(...values);
  return (
    <div>
      <div className="flex h-32 items-end gap-1">
        {points.map((p, idx) => (
          <div
            key={`${p.date}-${idx}`}
            className="flex-1 rounded-t bg-gradient-to-t from-violet-500/60 to-fuchsia-500/60"
            style={{ height: `${Math.max((p.revenue / max) * 100, 2)}%` }}
            title={`${p.date}: ${inr(p.revenue)}`}
          />
        ))}
      </div>
      <div className="mt-2 flex justify-between text-[11px] text-muted-foreground">
        <span>min {inr(min)}</span>
        <span>max {inr(max)}</span>
      </div>
    </div>
  );
}

export function ExecutivePage() {
  const overviewQ = useQuery({
    queryKey: ["exec-overview"],
    queryFn: () => api.executiveOverview(),
    refetchInterval: 15000,
  });
  const qc = useQueryClient();
  const toast = useToast();
  const activityQ = useQuery({
    queryKey: ["exec-activity"],
    queryFn: () => api.executiveActivity(),
    refetchInterval: 15000,
  });
  const revenueQ = useQuery({
    queryKey: ["exec-revenue", 14],
    queryFn: () => api.executiveRevenue(14),
  });

  const ov: ExecutiveOverview | undefined = overviewQ.data;
  const activity = activityQ.data ?? [];

  const clearActivity = useMutation({
    mutationFn: api.clearExecutiveActivity,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["exec-activity"] });
      toast.success("Feed cleared for you. Colleagues still see the full history.");
    },
    onError: (e) => toast.error(e instanceof ApiError ? e.message : "Couldn't clear the feed."),
  });

  return (
    <div>
      <PageHeader
        title="Executive dashboard"
        description="Live, read-only command view of marketplace revenue, operations and risk — auto-refreshing every 15 seconds."
      />

      <QueryState isLoading={overviewQ.isLoading} error={overviewQ.error}>
        {ov && (
          <div className="space-y-6">
            {/* Revenue KPIs */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <KpiTile label="Total revenue" value={inr(ov.revenue.total)} />
              <KpiTile label="Today" value={inr(ov.revenue.today)} />
              <KpiTile label="This month" value={inr(ov.revenue.month)} />
              <KpiTile label="This year" value={inr(ov.revenue.year)} />
            </div>

            {/* Operational stat tiles */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
              <StatTile label="Orders today" value={ov.orders.today} />
              <StatTile label="Pending orders" value={ov.orders.pending} tone="warning" />
              <StatTile label="Total orders" value={ov.orders.total} />
              <StatTile label="Active users" value={ov.users.active} />
              <StatTile label="Active retailers" value={ov.retailers.active} />
              <StatTile label="Sellers" value={ov.sellers.total} />
              <StatTile label="Returns today" value={ov.returnsToday} tone="warning" />
              <StatTile label="Refunds today" value={ov.refundsToday} tone="warning" />
              <StatTile label="Fraud alerts" value={ov.fraudAlerts} tone="destructive" />
              <StatTile label="Security alerts" value={ov.securityAlerts} tone="destructive" />
            </div>

            {/* Revenue bars */}
            <Card className="p-5">
              <h3 className="mb-4 font-display text-sm font-bold">Revenue · last 14 days</h3>
              <QueryState isLoading={revenueQ.isLoading} error={revenueQ.error}>
                <RevenueBars points={revenueQ.data ?? []} />
              </QueryState>
            </Card>

            {/* Top panels */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <TopList
                title="Top categories"
                rows={ov.topCategories.map((c) => ({
                  label: c.name,
                  value: c.count.toLocaleString("en-IN"),
                }))}
              />
              <TopList
                title="Top products"
                rows={ov.topProducts.map((p) => ({
                  label: p.title,
                  value: `★ ${p.rating} (${p.ratingCount})`,
                }))}
              />
              <TopList
                title="Top campaigns"
                rows={ov.topCampaigns.map((c) => ({
                  label: c.name,
                  value: `${c.clicks} clk · ${c.conversions} cv`,
                }))}
              />
              <TopList
                title="Top coupons"
                rows={ov.topCoupons.map((c) => ({
                  label: c.code,
                  value: `${c.usedCount} used`,
                }))}
              />
            </div>

            {/* System health + live activity */}
            <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
              <Card className="p-5">
                <h3 className="mb-3 font-display text-sm font-bold">System health</h3>
                <div className="space-y-3 text-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">API</span>
                    <Badge tone={healthTone(ov.systemHealth.api)}>{ov.systemHealth.api}</Badge>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">Database</span>
                    <Badge tone={healthTone(ov.systemHealth.db)}>{ov.systemHealth.db}</Badge>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">Uptime</span>
                    <span className="font-semibold">{String(ov.systemHealth.uptime)}</span>
                  </div>
                </div>
              </Card>

              <Card className="p-5 lg:col-span-2">
                <div className="mb-3 flex items-center justify-between gap-3">
                  <h3 className="font-display text-sm font-bold">Live activity</h3>
                  {activity.length > 0 && (
                    <Button
                      variant="ghost"
                      disabled={clearActivity.isPending}
                      // Says "my view" because it is exactly that: the feed is
                      // derived from live records, so this hides entries for
                      // this operator and destroys nothing.
                      title="Hide everything older than now — only in your view. Nothing is deleted."
                      onClick={() => clearActivity.mutate()}
                    >
                      <Eraser className="size-4" /> Clear my view
                    </Button>
                  )}
                </div>
                <QueryState isLoading={activityQ.isLoading} error={activityQ.error}>
                  {activity.length === 0 ? (
                    <StatePanel title="No recent activity" icon={<Activity />} />
                  ) : (
                    <ul className="space-y-2">
                      {[...activity]
                        .sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime())
                        .map((a: ActivityItem, idx) => {
                          const Icon = ACTIVITY_ICONS[a.type] ?? Activity;
                          return (
                            <li
                              key={`${a.at}-${idx}`}
                              className="flex items-center gap-3 rounded-xl border border-border bg-background/40 px-3 py-2"
                            >
                              <div className="grid size-8 shrink-0 place-items-center rounded-lg bg-secondary [&_svg]:size-4">
                                <Icon />
                              </div>
                              <span className="min-w-0 flex-1 truncate text-sm">{a.label}</span>
                              <span className="shrink-0 text-[11px] text-muted-foreground">
                                {new Date(a.at).toLocaleTimeString("en-IN")}
                              </span>
                            </li>
                          );
                        })}
                    </ul>
                  )}
                </QueryState>
              </Card>
            </div>
          </div>
        )}
      </QueryState>
    </div>
  );
}
