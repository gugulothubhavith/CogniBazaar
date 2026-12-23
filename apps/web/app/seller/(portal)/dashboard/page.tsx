"use client";

import { Boxes, IndianRupee, Plus, ShoppingBag, TrendingUp } from "lucide-react";
import Link from "next/link";
import { ProductImage } from "@/components/product/product-image";
import { SalesChart } from "@/components/seller/sales-chart";
import { SellerHub } from "@/components/seller/seller-hub";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth";
import { LOW_STOCK_THRESHOLD, REVENUE_WEEKS, weeklyRevenue } from "@/lib/data/seller-metrics";
import { useSellerDashboard, useSellerOrders } from "@/lib/data/use-seller";
import { useSellerProducts } from "@/lib/data/use-seller-products";
import { formatCompactINR, formatINR } from "@/lib/utils";

const STATUS_BADGE: Record<string, "default" | "accent" | "warning" | "success" | "destructive"> = {
  placed: "default",
  packed: "accent",
  shipped: "warning",
  out_for_delivery: "warning",
  delivered: "success",
  cancelled: "destructive",
};

export default function SellerDashboardPage() {
  const { isAuthed, ready } = useAuth();
  const dashboard = useSellerDashboard(ready && isAuthed);
  const ordersQuery = useSellerOrders("accepted", ready && isAuthed);
  const data = dashboard.data;
  const productsQuery = useSellerProducts(data?.seller.id);

  if (!ready || dashboard.isLoading) {
    return (
      <div className="space-y-8">
        <SellerHub />
        <div className="h-64 animate-pulse rounded-2xl border border-border bg-card/40" />
      </div>
    );
  }

  // Not an approved seller yet — the hub explains status (none / pending / rejected).
  if (!data) {
    return <SellerHub />;
  }

  const orders = ordersQuery.data ?? [];
  const recent = [...orders]
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 5);
  const series = weeklyRevenue(orders);
  const lowStock = (productsQuery.data ?? [])
    .filter((p) => p.stock < LOW_STOCK_THRESHOLD)
    .sort((a, b) => a.stock - b.stock)
    .slice(0, 5);

  // `value` is what the tile shows; `exact` is the unrounded figure, surfaced as
  // a title so a compacted number is never the only version available.
  const kpis = [
    {
      label: "Revenue (delivered)",
      value: formatCompactINR(data.revenue),
      exact: formatINR(data.revenue),
      icon: IndianRupee,
    },
    {
      label: "Orders",
      value: data.totalOrders.toLocaleString("en-IN"),
      exact: data.totalOrders.toLocaleString("en-IN"),
      icon: ShoppingBag,
    },
    {
      label: "Pending approval",
      value: data.pendingOrders.toLocaleString("en-IN"),
      exact: data.pendingOrders.toLocaleString("en-IN"),
      icon: TrendingUp,
    },
    {
      label: "Inventory value",
      value: formatCompactINR(data.inventoryValue),
      exact: formatINR(data.inventoryValue),
      icon: Boxes,
    },
  ];

  return (
    <div className="space-y-8">
      {/* Live seller hub — gates on /api/sellers/me status (none/pending/rejected/approved). */}
      <SellerHub />

      <div className="border-t border-border pt-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-3xl font-bold">Dashboard</h1>
            <p className="mt-1 text-muted-foreground">
              {data.activeProducts} live products · Welcome back, {data.seller.name} 👋
            </p>
          </div>
          <Button asChild variant="aurora">
            <Link href="/seller/products">
              <Plus /> Add product
            </Link>
          </Button>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
          {kpis.map((k) => {
            const Icon = k.icon;
            return (
              // min-w-0 lets the tile shrink below its own content width; without
              // it the grid track sizes to the longest figure and the tile runs
              // off the side of a phone. truncate is the last line of defence
              // once even the compacted form is too wide.
              <div key={k.label} className="min-w-0 rounded-2xl border border-border bg-card/40 p-5">
                <span className="grid size-9 place-items-center rounded-xl bg-primary/15 text-primary [&_svg]:size-4">
                  <Icon />
                </span>
                <p
                  title={k.exact}
                  className="mt-3 truncate font-display text-xl font-bold tabular-nums sm:text-2xl"
                >
                  {k.value}
                </p>
                <p className="truncate text-sm text-muted-foreground" title={k.label}>
                  {k.label}
                </p>
              </div>
            );
          })}
        </div>

        {/* min-w-0 lets the single mobile column shrink below the min-content
            width of the truncating rows inside these cards; without it a grid
            item's default `min-width: auto` sizes the track to the longest
            product name and pushes the card off the side of a phone. */}
        <div className="mt-4 grid gap-4 lg:grid-cols-3">
          <div className="min-w-0 rounded-2xl border border-border bg-card/40 p-5 lg:col-span-2">
            <div className="mb-4 flex items-center justify-between gap-3">
              <h2 className="min-w-0 truncate font-display text-lg font-bold">Revenue</h2>
              <Badge variant="outline" className="shrink-0">
                Last {REVENUE_WEEKS} weeks
              </Badge>
            </div>
            {orders.length > 0 ? (
              <SalesChart data={series} />
            ) : (
              <p className="grid h-48 place-items-center text-sm text-muted-foreground">
                Accepted orders will chart here.
              </p>
            )}
          </div>

          <div className="min-w-0 rounded-2xl border border-border bg-card/40 p-5">
            <h2 className="mb-4 font-display text-lg font-bold">Low stock</h2>
            {lowStock.length > 0 ? (
              <div className="space-y-3">
                {lowStock.map((p) => (
                  <div key={p.id} className="flex items-center gap-3">
                    <span className="relative size-10 shrink-0 overflow-hidden rounded-xl bg-secondary">
                      <ProductImage
                        src={p.images?.[0]}
                        alt={p.title}
                        emoji={p.emoji}
                        gradient={p.gradient}
                        emojiClass="text-xl"
                        sizes="40px"
                      />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{p.title}</p>
                      <p className="text-xs text-warning">
                        {p.stock === 0 ? "Out of stock" : `Only ${p.stock} left`}
                      </p>
                    </div>
                    <Button asChild size="sm" variant="secondary">
                      <Link href="/seller/products">Restock</Link>
                    </Button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                All products are well stocked (below {LOW_STOCK_THRESHOLD} units triggers an alert).
              </p>
            )}
          </div>
        </div>

        <div className="mt-4 rounded-2xl border border-border bg-card/40">
          <div className="flex items-center justify-between border-b border-border p-5">
            <h2 className="font-display text-lg font-bold">Recent orders</h2>
            <Link href="/seller/orders" className="text-sm text-primary hover:underline">
              View all
            </Link>
          </div>
          {recent.length > 0 ? (
            // min-w on the table is what makes the wrapper's overflow-x-auto do
            // anything: with `w-full` alone the table shrank to the phone's width
            // instead of scrolling, wrapping each order id across seven lines.
            <div className="overflow-x-auto">
              <table className="w-full min-w-[40rem] text-sm [&_td]:whitespace-nowrap [&_th]:whitespace-nowrap">
                <thead className="text-left text-muted-foreground">
                  <tr className="border-b border-border">
                    <th className="px-5 py-3 font-medium">Order</th>
                    <th className="px-5 py-3 font-medium">Product</th>
                    <th className="px-5 py-3 font-medium">Customer</th>
                    <th className="px-5 py-3 font-medium">Amount</th>
                    <th className="px-5 py-3 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {recent.map((o) => {
                    const first = o.items[0];
                    const extra = o.items.length - 1;
                    return (
                      <tr key={o.id} className="border-b border-border last:border-0">
                        <td className="px-5 py-3 font-medium">{o.id.slice(0, 12)}</td>
                        <td className="px-5 py-3">
                          <span className="relative mr-2 inline-block size-7 shrink-0 overflow-hidden rounded-md bg-secondary align-middle">
                            <ProductImage
                              src={first?.image ?? undefined}
                              alt={first?.title ?? "Order"}
                              emoji={first?.emoji ?? "📦"}
                              gradient="bg-secondary"
                              emojiClass="text-sm"
                              sizes="28px"
                            />
                          </span>
                          {first?.title ?? "Order"}
                          {extra > 0 ? ` +${extra} more` : ""}
                        </td>
                        <td className="px-5 py-3 text-muted-foreground">{o.user?.name ?? "Customer"}</td>
                        <td className="px-5 py-3 font-semibold">{formatINR(o.total)}</td>
                        <td className="px-5 py-3">
                          <Badge variant={STATUS_BADGE[o.status] ?? "default"} className="capitalize">
                            {o.status.replaceAll("_", " ")}
                          </Badge>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="p-5 text-sm text-muted-foreground">No accepted orders yet.</p>
          )}
        </div>
      </div>
    </div>
  );
}
