"use client";

import { ProductImage } from "@/components/product/product-image";
import { PriceHistoryChart } from "@/components/product/price-history-chart";
import { SalesChart } from "@/components/seller/sales-chart";
import { useAuth } from "@/lib/auth";
import { REVENUE_WEEKS, weeklyRevenue } from "@/lib/data/seller-metrics";
import { useSellerDashboard, useSellerOrders } from "@/lib/data/use-seller";
import { useSellerProducts } from "@/lib/data/use-seller-products";
import { formatINR } from "@/lib/utils";

export default function SellerAnalyticsPage() {
  const { isAuthed, ready } = useAuth();
  const dashboard = useSellerDashboard(ready && isAuthed);
  const ordersQuery = useSellerOrders("accepted", ready && isAuthed);
  const data = dashboard.data;
  const productsQuery = useSellerProducts(data?.seller.id);

  if (!ready || dashboard.isLoading) {
    return <div className="h-64 animate-pulse rounded-2xl border border-border bg-card/40" />;
  }
  if (!data) {
    return (
      <p className="rounded-2xl border border-border bg-card/40 p-5 text-sm text-muted-foreground">
        Analytics unlock once your seller account is approved.
      </p>
    );
  }

  const orders = ordersQuery.data ?? [];
  const series = weeklyRevenue(orders);
  const products = productsQuery.data ?? [];
  const top = [...products].sort((a, b) => b.ratingCount - a.ratingCount).slice(0, 5);
  const maxTop = Math.max(1, ...top.map((p) => p.ratingCount));
  const featured = top[0];

  const stats = [
    { label: "Revenue (delivered)", value: formatINR(data.revenue) },
    { label: "Total orders", value: data.totalOrders.toLocaleString("en-IN") },
    { label: "Avg. product price", value: formatINR(data.avgPrice) },
    { label: "Inventory value", value: formatINR(data.inventoryValue) },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold">Analytics</h1>
        <p className="mt-1 text-muted-foreground">Understand demand, conversion and pricing.</p>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {stats.map((s) => (
          <div key={s.label} className="rounded-2xl border border-border bg-card/40 p-5">
            <p className="font-display text-2xl font-bold">{s.value}</p>
            <p className="text-sm text-muted-foreground">{s.label}</p>
          </div>
        ))}
      </div>

      <div className="rounded-2xl border border-border bg-card/40 p-5">
        <h2 className="mb-4 font-display text-lg font-bold">
          Revenue trend <span className="text-sm font-normal text-muted-foreground">· last {REVENUE_WEEKS} weeks</span>
        </h2>
        {orders.length > 0 ? (
          <SalesChart data={series} />
        ) : (
          <p className="grid h-48 place-items-center text-sm text-muted-foreground">
            Accepted orders will chart here.
          </p>
        )}
      </div>

      <div className="rounded-2xl border border-border bg-card/40 p-5">
        <h2 className="mb-4 font-display text-lg font-bold">Top products by reviews</h2>
        {top.length > 0 ? (
          <div className="space-y-3">
            {top.map((p) => (
              <div key={p.id} className="flex items-center gap-3">
                <span className="relative size-9 shrink-0 overflow-hidden rounded-lg bg-secondary">
                  <ProductImage
                    src={p.images?.[0]}
                    alt={p.title}
                    emoji={p.emoji}
                    gradient={p.gradient}
                    emojiClass="text-lg"
                    sizes="36px"
                  />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{p.title}</p>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-secondary">
                    <div
                      className="h-full rounded-full bg-primary"
                      style={{ width: `${(p.ratingCount / maxTop) * 100}%` }}
                    />
                  </div>
                </div>
                <span className="text-sm font-semibold">{formatINR(p.price)}</span>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">Add products to see performance here.</p>
        )}
      </div>

      {featured && featured.priceHistory.length > 1 && (
        <div>
          <h2 className="mb-3 font-display text-lg font-bold">Price history · {featured.title}</h2>
          <PriceHistoryChart history={featured.priceHistory} registeredAt={featured.registeredAt} />
        </div>
      )}
    </div>
  );
}
