"use client";

import { Loader2, Printer } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { ProductImage } from "@/components/product/product-image";
import { SellerOrdersLive } from "@/components/seller/seller-orders-live";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { printDocumentPdf } from "@/lib/api";
import {
  type SellerOrder,
  useAdvanceSellerOrder,
  useRegenerateOrderDocuments,
  useSellerDocuments,
  useSellerOrders,
} from "@/lib/data/use-seller";
import { cn, formatINR } from "@/lib/utils";

type FulfilmentStatus = "packed" | "shipped" | "out_for_delivery" | "delivered" | "cancelled";

const STATUS_BADGE: Record<string, "default" | "accent" | "warning" | "success" | "destructive"> = {
  placed: "default",
  packed: "accent",
  shipped: "warning",
  out_for_delivery: "warning",
  delivered: "success",
  cancelled: "destructive",
};

// Seller-allowed forward transitions; "delivered" is confirmed by admin.
const NEXT_STATUS: Partial<Record<string, { to: "shipped" | "out_for_delivery"; label: string }>> = {
  packed: { to: "shipped", label: "Mark shipped" },
  shipped: { to: "out_for_delivery", label: "Mark out for delivery" },
};

const TABS: (FulfilmentStatus | "all")[] = [
  "all",
  "packed",
  "shipped",
  "out_for_delivery",
  "delivered",
  "cancelled",
];

const PRINTABLES = [
  { type: "awb_label", label: "AWB label" },
  { type: "shipping_label", label: "Shipping label" },
  { type: "package_invoice", label: "Packing invoice" },
] as const;

export default function SellerOrdersPage() {
  const [tab, setTab] = useState<FulfilmentStatus | "all">("all");
  const [printing, setPrinting] = useState<string | null>(null);

  // Fulfilment = orders the seller has accepted.
  const ordersQuery = useSellerOrders("accepted");
  const docsQuery = useSellerDocuments();
  const advance = useAdvanceSellerOrder();
  const regenerate = useRegenerateOrderDocuments();

  const orders = ordersQuery.data ?? [];
  const shown = tab === "all" ? orders : orders.filter((o) => o.status === tab);

  async function print(order: SellerOrder, type: string, label: string) {
    const key = `${order.id}:${type}`;
    setPrinting(key);
    try {
      let doc = (docsQuery.data ?? []).find((d) => d.orderId === order.id && d.type === type);
      if (!doc) {
        // Heal orders whose best-effort generation failed at accept time.
        const regenerated = await regenerate.mutateAsync(order.id);
        doc = regenerated.find((d) => d.type === type);
      }
      if (!doc) {
        toast.error(`${label} is not available for this order yet.`);
        return;
      }
      await printDocumentPdf(doc.id);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : `Could not print ${label}`);
    } finally {
      setPrinting(null);
    }
  }

  async function advanceStatus(order: SellerOrder) {
    const next = NEXT_STATUS[order.status];
    if (!next) return;
    try {
      await advance.mutateAsync({ id: order.id, status: next.to });
      toast.success(`Order marked ${next.to.replaceAll("_", " ")}`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not update the order");
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-3xl font-bold">Orders</h1>
        <p className="mt-1 text-muted-foreground">Process and fulfil customer orders.</p>
      </div>

      {/* Live approval queue — sellers must accept/reject incoming orders first. */}
      <section className="space-y-3">
        <h2 className="font-display text-lg font-bold">Approval queue</h2>
        <SellerOrdersLive />
      </section>

      <h2 className="font-display text-lg font-bold">Fulfilment</h2>
      <div className="flex flex-wrap gap-2">
        {TABS.map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={cn(
              "rounded-lg border px-3 py-1.5 text-sm capitalize transition",
              tab === t ? "border-primary bg-primary/10 text-primary" : "border-border hover:border-primary/40",
            )}
          >
            {t.replaceAll("_", " ")}
          </button>
        ))}
      </div>

      <div className="space-y-3">
        {ordersQuery.isLoading ? (
          <div className="flex items-center gap-2 rounded-2xl border border-border bg-card/40 p-5 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" /> Loading orders…
          </div>
        ) : (
          <>
            {shown.map((o) => {
              const first = o.items[0];
              const extra = o.items.length - 1;
              const next = NEXT_STATUS[o.status];
              const placed = new Date(o.createdAt).toLocaleDateString("en-IN", {
                day: "numeric",
                month: "short",
              });
              return (
                <div
                  key={o.id}
                  className="flex flex-wrap items-center gap-4 rounded-2xl border border-border bg-card/40 p-4"
                >
                  <span className="relative size-12 shrink-0 overflow-hidden rounded-xl bg-secondary">
                    <ProductImage
                      src={first?.image ?? undefined}
                      alt={first?.title ?? "Order"}
                      emoji={first?.emoji ?? "📦"}
                      gradient="bg-secondary"
                      emojiClass="text-2xl"
                      sizes="48px"
                    />
                  </span>
                  {/*
                    basis-56 is what makes flex-wrap actually wrap here. With
                    `flex-1` alone the item's basis is 0, so the line never
                    exceeded 100% and never broke — instead this block absorbed
                    all the shrink and collapsed to ~68px on a phone, stacking
                    the order reference into a five-line ribbon while the four
                    print buttons kept their full width. Below 224px of free
                    space it now takes a line of its own.
                  */}
                  <div className="min-w-0 flex-1 basis-56">
                    <p className="truncate font-semibold">
                      {first?.title ?? "Order"}
                      {extra > 0 ? ` +${extra} more` : ""}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      {o.id.slice(0, 12)} · {o.user?.name ?? "Customer"} · {placed} · {o.items.length} item(s)
                    </p>
                  </div>
                  <p className="shrink-0 font-display font-bold">{formatINR(o.total)}</p>
                  <Badge variant={STATUS_BADGE[o.status] ?? "default"} className="capitalize">
                    {o.status.replaceAll("_", " ")}
                  </Badge>
                  {/* The print actions take a full row on a phone rather than
                      competing with the order details for the same line. */}
                  <div className="flex w-full flex-wrap gap-2 sm:w-auto">
                    {o.status !== "cancelled" &&
                      PRINTABLES.map((p) => (
                        <Button
                          key={p.type}
                          size="sm"
                          variant="ghost"
                          disabled={printing === `${o.id}:${p.type}`}
                          onClick={() => print(o, p.type, p.label)}
                        >
                          {printing === `${o.id}:${p.type}` ? (
                            <Loader2 className="size-4 animate-spin" />
                          ) : (
                            <Printer className="size-4" />
                          )}
                          {p.label}
                        </Button>
                      ))}
                    {next && (
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={advance.isPending}
                        onClick={() => advanceStatus(o)}
                      >
                        {next.label}
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
            {shown.length === 0 && (
              <div className="grid place-items-center rounded-2xl border border-dashed border-border py-16 text-muted-foreground">
                No {tab === "all" ? "" : `${tab.replaceAll("_", " ")} `}orders yet.
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
