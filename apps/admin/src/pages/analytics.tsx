import { PageHeader, QueryState } from "@/components/page";
import { Badge, Button, Card, Select, StatePanel } from "@/components/ui/primitives";
import { API_BASE, api, getToken } from "@/lib/api";
import type {
  AnalyticsBreakdownRow,
  AnalyticsOverview,
  AnalyticsPayments,
  FunnelStep,
} from "@/lib/types";
import { useQuery } from "@tanstack/react-query";
import { BarChart3, Download, Package, TrendingDown, TrendingUp } from "lucide-react";
import { useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

const inr = (n: number) => `₹${n.toLocaleString("en-IN")}`;
const compact = (n: number) =>
  n >= 10_000_000
    ? `₹${(n / 10_000_000).toFixed(1)}Cr`
    : n >= 100_000
      ? `₹${(n / 100_000).toFixed(1)}L`
      : n >= 1_000
        ? `₹${(n / 1_000).toFixed(0)}k`
        : `₹${n}`;

const RANGES = [
  { days: 7, label: "Last 7 days" },
  { days: 30, label: "Last 30 days" },
  { days: 90, label: "Last 90 days" },
  { days: 365, label: "Last 12 months" },
];

/**
 * A KPI with its period-on-period change.
 *
 * `delta` is null when the prior period was zero — there is no percentage to
 * report, and rendering "+∞%" or "+100%" would both be lies. It shows "—".
 */
function Kpi({
  label,
  value,
  delta,
  hint,
}: {
  label: string;
  value: string;
  delta: number | null;
  hint?: string;
}) {
  const up = delta !== null && delta > 0;
  const down = delta !== null && delta < 0;

  return (
    // min-w-0 + truncate: these tiles sit two- and four-up in a grid, so a long
    // figure would otherwise widen the track and spill past the card border.
    <Card className="min-w-0 p-5">
      <p
        className="truncate text-xs font-semibold uppercase tracking-wider text-muted-foreground"
        title={label}
      >
        {label}
      </p>
      <p
        title={value}
        className="mt-1.5 truncate font-display text-xl font-bold tracking-tight tabular-nums sm:text-2xl"
      >
        {value}
      </p>
      <div className="mt-1 flex items-center gap-1.5 text-xs">
        {delta === null ? (
          <span className="text-muted-foreground" title="No comparable prior period">
            —
          </span>
        ) : (
          <span
            className={`inline-flex items-center gap-1 font-semibold ${
              up ? "text-success" : down ? "text-destructive" : "text-muted-foreground"
            }`}
          >
            {up ? <TrendingUp className="size-3.5" /> : down ? <TrendingDown className="size-3.5" /> : null}
            {delta > 0 ? "+" : ""}
            {delta}%
          </span>
        )}
        <span className="text-muted-foreground">{hint ?? "vs previous period"}</span>
      </div>
    </Card>
  );
}

function RevenueChart({ series }: { series: { date: string; revenue: number; orders: number }[] }) {
  if (series.every((d) => d.revenue === 0)) {
    return (
      <div className="grid h-64 place-items-center text-sm text-muted-foreground">
        No revenue in this period.
      </div>
    );
  }
  return (
    <ResponsiveContainer width="100%" height={256}>
      <AreaChart data={series} margin={{ top: 8, right: 8, bottom: 0, left: -12 }}>
        <defs>
          <linearGradient id="rev" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#7c3aed" stopOpacity={0.5} />
            <stop offset="100%" stopColor="#7c3aed" stopOpacity={0.02} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="currentColor" className="text-border" vertical={false} />
        <XAxis
          dataKey="date"
          tick={{ fontSize: 11 }}
          stroke="currentColor"
          className="text-muted-foreground"
          // Long ranges would otherwise stack 365 unreadable labels.
          interval="preserveStartEnd"
          minTickGap={40}
          tickFormatter={(d: string) => d.slice(5)}
        />
        <YAxis
          tick={{ fontSize: 11 }}
          stroke="currentColor"
          className="text-muted-foreground"
          tickFormatter={compact}
          width={56}
        />
        <Tooltip
          contentStyle={{ fontSize: 12, borderRadius: 10 }}
          formatter={(v: number, name: string) => [name === "revenue" ? inr(v) : v, name]}
        />
        <Area type="monotone" dataKey="revenue" stroke="#7c3aed" strokeWidth={2} fill="url(#rev)" />
      </AreaChart>
    </ResponsiveContainer>
  );
}

function Funnel({ steps, note }: { steps: FunnelStep[]; note: string }) {
  const top = steps[0]?.count ?? 0;
  return (
    <Card className="p-5">
      <h3 className="font-display text-sm font-bold">Checkout funnel</h3>
      <div className="mt-4 space-y-3">
        {steps.map((s, i) => {
          const width = top === 0 ? 0 : Math.max(2, (s.count / top) * 100);
          // Drop-off from the *previous* step is what tells you where to look.
          const prev = steps[i - 1]?.count;
          const dropped = prev !== undefined && prev > 0 ? prev - s.count : null;
          return (
            <div key={s.step}>
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <span className="font-medium">{s.step}</span>
                <span className="tabular-nums">
                  <span className="font-semibold">{s.count}</span>
                  {s.ratePct !== null && (
                    <span className="ml-2 text-muted-foreground">{s.ratePct}%</span>
                  )}
                </span>
              </div>
              <div className="mt-1 h-2.5 overflow-hidden rounded-full bg-secondary">
                <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${width}%` }} />
              </div>
              {dropped !== null && dropped > 0 && (
                <p className="mt-0.5 text-xs text-destructive">
                  −{dropped} lost at this step
                </p>
              )}
            </div>
          );
        })}
      </div>
      <p className="mt-4 text-xs text-muted-foreground">{note}</p>
    </Card>
  );
}

function Breakdown({
  title,
  rows,
  emptyLabel,
}: {
  title: string;
  rows: AnalyticsBreakdownRow[];
  emptyLabel: string;
}) {
  const max = Math.max(...rows.map((r) => r.revenue), 1);
  return (
    <Card className="p-5">
      <h3 className="mb-3 font-display text-sm font-bold">{title}</h3>
      {rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">{emptyLabel}</p>
      ) : (
        <div className="space-y-2.5">
          {rows.map((r) => (
            <div key={r.key}>
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <span className="truncate font-medium" title={r.label}>
                  {r.label}
                </span>
                <span className="shrink-0 tabular-nums font-semibold">{inr(r.revenue)}</span>
              </div>
              <div className="mt-1 flex items-center gap-2">
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-secondary">
                  <div
                    className="h-full rounded-full bg-accent"
                    style={{ width: `${(r.revenue / max) * 100}%` }}
                  />
                </div>
                <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                  {r.orders} {r.orders === 1 ? "order" : "orders"} · {r.units}u
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}

function Payments({ data }: { data: AnalyticsPayments }) {
  return (
    <Card className="p-5">
      <h3 className="font-display text-sm font-bold">Payment health</h3>
      <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          ["Attempts", data.attempts, "default"],
          ["Succeeded", data.succeeded, "success"],
          ["Declined", data.failed, "destructive"],
          ["Abandoned", data.abandoned, "warning"],
        ].map(([label, value, tone]) => (
          <div key={String(label)} className="rounded-xl bg-secondary/40 p-3">
            <p className="text-xs text-muted-foreground">{String(label)}</p>
            <p className="font-display text-lg font-bold">{Number(value)}</p>
            <Badge tone={tone as "default" | "success" | "destructive" | "warning"}>
              {data.attempts === 0
                ? "—"
                : `${Math.round((Number(value) / data.attempts) * 100)}%`}
            </Badge>
          </div>
        ))}
      </div>

      {/* Declines and abandonment are different problems owned by different
          people, so they are never merged into a single "failed" number. */}
      <p className="mt-3 text-xs text-muted-foreground">
        Declined = the gateway or bank refused. Abandoned = the shopper left checkout without
        paying.
      </p>

      {data.byMethod.length > 0 && (
        <div className="mt-4">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            By method
          </p>
          <div className="space-y-1.5">
            {data.byMethod.map((m) => (
              <div key={m.method} className="flex items-center justify-between text-sm">
                <span className="capitalize">{m.method}</span>
                <span className="tabular-nums text-muted-foreground">
                  {m.succeeded}/{m.attempts}
                  {m.successRatePct !== null && (
                    <span
                      className={`ml-2 font-semibold ${
                        m.successRatePct >= 90
                          ? "text-success"
                          : m.successRatePct >= 70
                            ? "text-warning"
                            : "text-destructive"
                      }`}
                    >
                      {m.successRatePct}%
                    </span>
                  )}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </Card>
  );
}

function Cohorts({ months }: { months: number }) {
  const q = useQuery({
    queryKey: ["analytics-cohorts", months],
    queryFn: () => api.analyticsCohorts(months),
  });

  return (
    <Card className="p-5">
      <h3 className="font-display text-sm font-bold">Repeat purchase by acquisition month</h3>
      <p className="mt-0.5 text-xs text-muted-foreground">
        Share of each month's new customers who ordered again N months later.
      </p>
      <QueryState isLoading={q.isLoading} error={q.error}>
        {(q.data?.rows ?? []).length === 0 ? (
          <p className="mt-4 text-sm text-muted-foreground">Not enough order history yet.</p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-xs uppercase tracking-wider text-muted-foreground">
                  <th className="pb-2 text-left font-semibold">Cohort</th>
                  <th className="pb-2 text-right font-semibold">Size</th>
                  {Array.from({ length: (q.data?.periods ?? 6) + 1 }, (_, i) => (
                    <th key={i} className="pb-2 text-right font-semibold">
                      M{i}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {(q.data?.rows ?? []).map((row) => (
                  <tr key={row.cohort} className="border-t border-border">
                    <td className="py-2 font-medium">{row.cohort}</td>
                    <td className="py-2 text-right tabular-nums text-muted-foreground">
                      {row.customers}
                    </td>
                    {row.retention.map((v, i) => (
                      <td
                        key={`${row.cohort}-${i}`}
                        className="py-2 text-right tabular-nums"
                        // A month that hasn't elapsed shows blank, not 0% —
                        // otherwise a young cohort reads as total churn.
                        title={v === null ? "This month hasn't happened yet" : undefined}
                      >
                        {v === null ? (
                          <span className="text-muted-foreground/40">·</span>
                        ) : (
                          <span
                            className="rounded px-1.5 py-0.5"
                            style={{
                              backgroundColor: `rgb(124 58 237 / ${Math.min(v / 100, 1) * 0.25})`,
                            }}
                          >
                            {v}%
                          </span>
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </QueryState>
    </Card>
  );
}

export default function AnalyticsPage() {
  const [days, setDays] = useState(30);
  const q = useQuery({
    queryKey: ["analytics-overview", days],
    queryFn: () => api.analyticsOverview({ days }),
  });
  const data = q.data as AnalyticsOverview | undefined;

  /**
   * CSV download.
   *
   * Fetched with the bearer token and handed to the browser as a blob rather
   * than opened as a plain link — the export endpoint is authenticated, and a
   * bare `window.open` would arrive without the header and 401.
   */
  async function download(dataset: string) {
    const res = await fetch(`${API_BASE}${api.analyticsExportPath(dataset, days)}`, {
      headers: { Authorization: `Bearer ${getToken() ?? ""}` },
    });
    if (!res.ok) return;
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `cognibazaar-${dataset}-${days}d.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div>
      <PageHeader
        title="Analytics"
        description="Revenue, funnel, retention and operational health. Computed live from orders and payments — no separate warehouse, so figures are always current."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Select value={String(days)} onChange={(e) => setDays(Number(e.target.value))}>
              {RANGES.map((r) => (
                <option key={r.days} value={r.days}>
                  {r.label}
                </option>
              ))}
            </Select>
            <Button variant="secondary" onClick={() => download("revenue")}>
              <Download className="size-4" /> Export CSV
            </Button>
          </div>
        }
      />

      <QueryState isLoading={q.isLoading} error={q.error}>
        {!data ? (
          <StatePanel title="No analytics yet" icon={<BarChart3 />}>
            Once orders start flowing, this page fills in.
          </StatePanel>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <Kpi label="GMV" value={inr(data.revenue.gmv)} delta={data.revenue.deltas.gmv} />
              <Kpi
                label="Net revenue"
                value={inr(data.revenue.net)}
                delta={null}
                hint="commission + platform fee"
              />
              <Kpi label="Orders" value={String(data.revenue.orders)} delta={data.revenue.deltas.orders} />
              <Kpi label="Avg order value" value={inr(data.revenue.aov)} delta={data.revenue.deltas.aov} />
            </div>

            <Card className="p-5">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="font-display text-sm font-bold">Revenue</h3>
                <span className="text-xs text-muted-foreground">
                  {data.revenue.customers} distinct {data.revenue.customers === 1 ? "buyer" : "buyers"}
                </span>
              </div>
              <RevenueChart series={data.revenue.series} />
            </Card>

            <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
              <Funnel steps={data.funnel.steps} note={data.funnel.note} />
              <Payments data={data.payments} />
            </div>

            <div className="grid grid-cols-1 gap-3 lg:grid-cols-2 xl:grid-cols-4">
              <Breakdown title="Top categories" rows={data.performance.categories} emptyLabel="No sales yet." />
              <Breakdown title="Top brands" rows={data.performance.brands} emptyLabel="No sales yet." />
              <Breakdown title="Top sellers" rows={data.performance.sellers} emptyLabel="No sales yet." />
              <Breakdown title="Top products" rows={data.performance.products} emptyLabel="No sales yet." />
            </div>

            <Cohorts months={6} />

            <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
              <Card className="p-5">
                <h3 className="font-display text-sm font-bold">Inventory health</h3>
                <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {[
                    ["Products", data.inventory.total, "default"],
                    ["Out of stock", data.inventory.outOfStock, "destructive"],
                    ["Low stock", data.inventory.lowStock, "warning"],
                    ["No imagery", data.inventory.noImagery, "warning"],
                    ["Unpriced", data.inventory.unpriced, "destructive"],
                  ].map(([label, value, tone]) => (
                    <div key={String(label)} className="rounded-xl bg-secondary/40 p-3">
                      <p className="text-xs text-muted-foreground">{String(label)}</p>
                      <p className="font-display text-lg font-bold">{Number(value)}</p>
                      {Number(value) > 0 && String(label) !== "Products" && (
                        <Badge tone={tone as "destructive" | "warning"}>needs attention</Badge>
                      )}
                    </div>
                  ))}
                </div>
                {data.inventory.lowest.length > 0 && (
                  <div className="mt-4">
                    <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Running out first
                    </p>
                    <div className="space-y-1">
                      {data.inventory.lowest.slice(0, 5).map((p) => (
                        <div key={p.id} className="flex items-center justify-between gap-3 text-sm">
                          <span className="truncate">{p.title}</span>
                          <Badge tone={p.stock <= 5 ? "destructive" : "warning"}>{p.stock} left</Badge>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </Card>

              <Card className="p-5">
                <h3 className="font-display text-sm font-bold">Support load</h3>
                <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {[
                    ["Total", data.support.total],
                    ["Open", data.support.open],
                    ["In progress", data.support.inProgress],
                    ["Urgent", data.support.urgent],
                  ].map(([label, value]) => (
                    <div key={String(label)} className="rounded-xl bg-secondary/40 p-3">
                      <p className="text-xs text-muted-foreground">{String(label)}</p>
                      <p className="font-display text-lg font-bold">{Number(value)}</p>
                    </div>
                  ))}
                </div>
                <p className="mt-3 text-sm">
                  Average time to resolve:{" "}
                  <span className="font-semibold">
                    {data.support.avgResolutionHours === null
                      ? "—"
                      : `${data.support.avgResolutionHours}h`}
                  </span>
                </p>
                {/* Stated plainly rather than presented as a true SLA: the model
                    has no resolution timestamp, so this is an upper bound. */}
                <p className="mt-1 text-xs text-muted-foreground">{data.support.avgResolutionCaveat}</p>
                {data.support.byCategory.length > 0 && (
                  <div className="mt-4 flex flex-wrap gap-1.5">
                    {data.support.byCategory.map((c) => (
                      <Badge key={c.key} tone="muted">
                        {c.key} · {c.count}
                      </Badge>
                    ))}
                  </div>
                )}
              </Card>
            </div>

            <div className="flex flex-wrap gap-2">
              {["categories", "brands", "sellers", "products", "payments"].map((d) => (
                <Button key={d} variant="ghost" onClick={() => download(d)}>
                  <Package className="size-4" /> Export {d}
                </Button>
              ))}
            </div>
          </div>
        )}
      </QueryState>
    </div>
  );
}
