import { PageHeader, QueryState } from "@/components/page";
import { Badge, Card } from "@/components/ui/primitives";
import { api } from "@/lib/api";
import { formatCompact, formatINR } from "@/lib/cn";
import type { Category } from "@/lib/types";
import { useQuery } from "@tanstack/react-query";
import {
  Boxes,
  Image as ImageIcon,
  MonitorSmartphone,
  Package,
  Star,
  Store,
  ToggleRight,
  TrendingUp,
} from "lucide-react";
import type { ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

const CHART_COLORS = [
  "#7c3aed",
  "#db2777",
  "#06b6d4",
  "#f59e0b",
  "#10b981",
  "#6366f1",
  "#ec4899",
  "#14b8a6",
];

function Kpi({
  icon,
  label,
  value,
  sub,
  tone = "primary",
}: {
  icon: ReactNode;
  label: string;
  value: string;
  sub?: string;
  tone?: "primary" | "accent" | "success" | "warning";
}) {
  const toneCls = {
    primary: "bg-primary/15 text-primary",
    accent: "bg-accent/15 text-accent",
    success: "bg-success/15 text-success",
    warning: "bg-warning/15 text-warning",
  }[tone];
  return (
    // min-w-0 lets the grid track shrink below the tile's own content width, and
    // truncate keeps a long figure inside the card instead of spilling over its
    // border — these sit two-up on a phone, which leaves very little room.
    <Card className="min-w-0 p-5">
      <div className="flex items-center justify-between">
        <span className={`grid size-9 place-items-center rounded-xl [&_svg]:size-4 ${toneCls}`}>
          {icon}
        </span>
      </div>
      <p
        title={value}
        className="mt-3 truncate font-display text-xl font-bold tabular-nums sm:text-2xl"
      >
        {value}
      </p>
      <p className="truncate text-sm text-muted-foreground" title={label}>
        {label}
      </p>
      {sub && (
        <p className="mt-0.5 truncate text-xs text-muted-foreground/70" title={sub}>
          {sub}
        </p>
      )}
    </Card>
  );
}

function ChartTooltip({
  active,
  payload,
  label,
  fmt,
}: {
  active?: boolean;
  // biome-ignore lint/suspicious/noExplicitAny: recharts payload
  payload?: any[];
  label?: string;
  fmt?: (n: number) => string;
}) {
  if (!active || !payload?.length) return null;
  const v = payload[0].value as number;
  return (
    <div className="rounded-lg border border-border bg-popover px-3 py-1.5 text-xs shadow-xl">
      <p className="font-semibold">{label}</p>
      <p className="text-muted-foreground">{fmt ? fmt(v) : v}</p>
    </div>
  );
}

export function DashboardPage() {
  const navigate = useNavigate();
  const categoriesQ = useQuery({ queryKey: ["categories"], queryFn: api.categories });
  const productsQ = useQuery({ queryKey: ["all-products"], queryFn: () => api.allProducts() });
  const adsQ = useQuery({ queryKey: ["ads"], queryFn: () => api.ads() });
  const flagsQ = useQuery({ queryKey: ["flags"], queryFn: api.flags });
  const releasesQ = useQuery({ queryKey: ["releases"], queryFn: () => api.releases() });
  const sellersQ = useQuery({ queryKey: ["sellers"], queryFn: api.sellers });

  const isLoading =
    categoriesQ.isLoading ||
    productsQ.isLoading ||
    adsQ.isLoading ||
    flagsQ.isLoading ||
    releasesQ.isLoading;
  const error =
    categoriesQ.error ||
    productsQ.error ||
    adsQ.error ||
    flagsQ.error ||
    releasesQ.error ||
    sellersQ.error;

  const categories = (categoriesQ.data ?? []) as Category[];
  const products = productsQ.data ?? [];
  const ads = adsQ.data ?? [];
  const flags = flagsQ.data ?? [];
  const releases = releasesQ.data ?? [];
  const sellers = sellersQ.data ?? [];

  // ── Real, catalog-derived analytics ──
  const totalProducts = products.length;
  const inStock = products.filter((p) => p.inStock).length;
  const inStockPct = totalProducts ? Math.round((inStock / totalProducts) * 100) : 0;
  const avgRating = totalProducts ? products.reduce((a, p) => a + p.rating, 0) / totalProducts : 0;
  const catalogValue = products.reduce((a, p) => a + p.mrp, 0);
  const avgDiscount = totalProducts
    ? Math.round(products.reduce((a, p) => a + (p.discountPct ?? 0), 0) / totalProducts)
    : 0;
  const activeAds = ads.filter((a) => a.active).length;
  const liveFlags = flags.filter((f) => f.enabled).length;

  const byCategory = categories
    .map((c) => ({
      name: c.name,
      products: c._count?.products ?? products.filter((p) => p.categorySlug === c.slug).length,
    }))
    .sort((a, b) => b.products - a.products);

  const platformData = ["windows", "mac", "android", "ios"].map((p) => ({
    name: p,
    value: releases.filter((r) => r.platform === p).length,
  }));

  return (
    <div>
      <PageHeader
        title="Marketplace overview"
        description="Live signals from the CogniBazaar catalog, storefront content and release channels."
        actions={<Badge tone="success">● Connected to API</Badge>}
      />

      <QueryState isLoading={isLoading} error={error}>
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <Kpi
            icon={<Package />}
            label="Products live"
            value={totalProducts.toLocaleString("en-IN")}
            sub={`${inStockPct}% in stock`}
          />
          <Kpi
            icon={<Boxes />}
            label="Categories"
            value={String(categories.length)}
            sub={`${sellers.length} sellers`}
            tone="accent"
          />
          <Kpi
            icon={<Star />}
            label="Avg. rating"
            value={avgRating.toFixed(2)}
            sub={`${avgDiscount}% avg. discount`}
            tone="warning"
          />
          <Kpi
            icon={<TrendingUp />}
            label="Catalog value"
            value={formatINR(catalogValue)}
            sub="sum of MRP"
            tone="success"
          />
        </div>

        <div className="mt-4 grid grid-cols-2 gap-4 lg:grid-cols-4">
          <Kpi
            icon={<ImageIcon />}
            label="Active ad slots"
            value={`${activeAds}/8`}
            sub="homepage 8-col grid"
          />
          <Kpi
            icon={<ToggleRight />}
            label="Live feature flags"
            value={`${liveFlags}/${flags.length}`}
            sub="remote config"
            tone="accent"
          />
          <Kpi
            icon={<MonitorSmartphone />}
            label="Release channels"
            value={String(releases.length)}
            sub="win · mac · android · ios"
            tone="success"
          />
          <Kpi
            icon={<Store />}
            label="Sellers"
            value={String(sellers.length)}
            sub="B2B2C partners"
            tone="warning"
          />
        </div>

        <div className="mt-6 grid gap-4 lg:grid-cols-3">
          <Card className="p-5 lg:col-span-2">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-display text-lg font-bold">Products by category</h2>
              <button
                type="button"
                onClick={() => navigate("/products")}
                className="text-sm text-primary hover:underline"
              >
                View catalog
              </button>
            </div>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={byCategory} margin={{ top: 4, right: 8, left: -18, bottom: 4 }}>
                <CartesianGrid strokeDasharray="4 6" stroke="hsl(var(--border))" vertical={false} />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }}
                  interval={0}
                  angle={-25}
                  textAnchor="end"
                  height={60}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }}
                  allowDecimals={false}
                />
                <Tooltip cursor={{ fill: "hsl(var(--secondary))" }} content={<ChartTooltip />} />
                <Bar dataKey="products" radius={[6, 6, 0, 0]}>
                  {byCategory.map((_, i) => (
                    <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </Card>

          <Card className="p-5">
            <h2 className="mb-4 font-display text-lg font-bold">Release channels</h2>
            <ResponsiveContainer width="100%" height={200}>
              <PieChart>
                <Pie
                  data={platformData}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={48}
                  outerRadius={78}
                  paddingAngle={3}
                >
                  {platformData.map((_, i) => (
                    <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip content={<ChartTooltip />} />
              </PieChart>
            </ResponsiveContainer>
            <div className="mt-2 space-y-1.5">
              {releases.slice(0, 4).map((r) => (
                <div key={r.id} className="flex items-center justify-between text-sm">
                  <span className="capitalize text-muted-foreground">{r.platform}</span>
                  <span className="font-mono font-semibold">v{r.version}</span>
                </div>
              ))}
            </div>
          </Card>
        </div>

        <div className="mt-4 grid gap-4 lg:grid-cols-3">
          <Card className="p-5">
            <p className="text-sm text-muted-foreground">Catalog health</p>
            <p className="mt-1 font-display text-3xl font-bold">{inStockPct}%</p>
            <p className="text-sm text-muted-foreground">
              in stock · {totalProducts - inStock} out of stock
            </p>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-secondary">
              <div className="h-full rounded-full bg-success" style={{ width: `${inStockPct}%` }} />
            </div>
          </Card>
          <Card className="p-5">
            <p className="text-sm text-muted-foreground">Avg. customer rating</p>
            <p className="mt-1 font-display text-3xl font-bold">{avgRating.toFixed(2)} ★</p>
            <p className="text-sm text-muted-foreground">
              across {formatCompact(products.reduce((a, p) => a + p.ratingCount, 0))} reviews
            </p>
          </Card>
          <Card className="p-5">
            <p className="text-sm text-muted-foreground">Avg. discount vs MRP</p>
            <p className="mt-1 font-display text-3xl font-bold">{avgDiscount}%</p>
            <p className="text-sm text-muted-foreground">storefront-wide savings</p>
          </Card>
        </div>
      </QueryState>
    </div>
  );
}
