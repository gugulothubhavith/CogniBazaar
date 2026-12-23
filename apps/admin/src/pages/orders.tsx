import { PageHeader, QueryState } from "@/components/page";
import { Badge, Button, Card, Spinner, StatePanel } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { ApiError, api } from "@/lib/api";
import type { AdminOrder, AdminOrderItem } from "@/lib/types";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { PackageCheck, Truck } from "lucide-react";
import { useState } from "react";

type BadgeTone = "default" | "primary" | "accent" | "success" | "warning" | "destructive" | "muted";

const inr = (n: number) => `₹${n.toLocaleString("en-IN")}`;

const STATUS_LABELS: Record<string, string> = {
  placed: "Placed",
  packed: "Packed",
  shipped: "Shipped",
  out_for_delivery: "Out for delivery",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

const STATUS_TONES: Record<string, BadgeTone> = {
  placed: "default",
  packed: "warning",
  shipped: "primary",
  out_for_delivery: "accent",
  delivered: "success",
  cancelled: "destructive",
};

// Mirrors the server's forward-only transition map (OrdersService.setStatus).
const TRANSITIONS: Record<string, string[]> = {
  placed: ["packed", "cancelled"],
  packed: ["shipped", "cancelled"],
  shipped: ["out_for_delivery", "cancelled"],
  out_for_delivery: ["delivered"],
  delivered: [],
  cancelled: [],
};

const FILTERS = [
  "all",
  "placed",
  "packed",
  "shipped",
  "out_for_delivery",
  "delivered",
  "cancelled",
] as const;

/**
 * Lead product photo for an order row.
 *
 * This slot used to be a generic truck glyph on every order, which made a list
 * of orders visually identical and forced staff to read ids to tell them apart.
 * Falls back through the item's emoji to the truck when a product has no photo.
 */
function OrderThumb({ item }: { item: AdminOrderItem | undefined }) {
  const [failed, setFailed] = useState(false);
  const showImage = item?.image && !failed;

  return (
    <div className="grid size-12 shrink-0 place-items-center overflow-hidden rounded-xl bg-gradient-to-br from-sky-500/30 to-violet-500/30">
      {showImage ? (
        <img
          src={item.image ?? ""}
          alt={item.title}
          loading="lazy"
          className="size-full object-cover"
          onError={() => setFailed(true)}
        />
      ) : item?.emoji ? (
        <span className="text-xl">{item.emoji}</span>
      ) : (
        <Truck className="size-5" />
      )}
    </div>
  );
}

function OrderRow({ order }: { order: AdminOrder }) {
  const toast = useToast();
  const qc = useQueryClient();

  const advance = useMutation({
    mutationFn: (status: string) => api.setOrderStatus(order.id, status),
    onSuccess: (_data, status) => {
      toast.success(
        status === "delivered"
          ? "Order delivered — customer invoice generated"
          : `Order marked ${STATUS_LABELS[status] ?? status}`,
      );
      qc.invalidateQueries({ queryKey: ["admin-orders"] });
      if (status === "delivered") qc.invalidateQueries({ queryKey: ["invoices"] });
    },
    onError: (e) =>
      toast.error(e instanceof ApiError ? e.message : "Couldn't update the order status."),
  });

  const itemsSummary = order.items
    .map((i) => `${i.title}${i.qty > 1 ? ` ×${i.qty}` : ""}`)
    .join(" · ");
  const nextStatuses = TRANSITIONS[order.status] ?? [];

  return (
    <Card className="p-4">
      <div className="flex flex-wrap items-center gap-4">
        <OrderThumb item={order.items[0]} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-mono text-sm font-semibold tracking-wide">{order.id}</p>
            <Badge tone={STATUS_TONES[order.status] ?? "default"}>
              {STATUS_LABELS[order.status] ?? order.status}
            </Badge>
            {order.approvalStatus === "pending" && <Badge tone="warning">seller review</Badge>}
            {order.approvalStatus === "rejected" && <Badge tone="destructive">rejected</Badge>}
          </div>
          <p className="truncate text-sm text-muted-foreground">
            {order.user.name} · {order.user.email}
          </p>
          <p className="truncate text-xs text-muted-foreground">{itemsSummary}</p>
          {order.trackingId && (
            <p className="text-xs text-muted-foreground">
              {order.courier ? `${order.courier} · ` : ""}
              {order.trackingId}
            </p>
          )}
        </div>
        <div className="shrink-0 text-right">
          <p className="font-display font-bold">{inr(order.total)}</p>
          <p className="text-xs text-muted-foreground">
            {new Date(order.createdAt).toLocaleDateString("en-IN")}
          </p>
        </div>
        {nextStatuses.length > 0 && (
          <div className="flex shrink-0 flex-col gap-1.5">
            {nextStatuses.map((status) => (
              <Button
                key={status}
                size="sm"
                variant={status === "cancelled" ? "destructive" : "outline"}
                loading={advance.isPending}
                onClick={() => advance.mutate(status)}
              >
                {status === "cancelled" ? "Cancel order" : `Mark ${STATUS_LABELS[status]}`}
              </Button>
            ))}
          </div>
        )}
      </div>
    </Card>
  );
}

export function OrdersPage() {
  const ordersQ = useQuery({ queryKey: ["admin-orders"], queryFn: () => api.adminOrders() });
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("all");

  const orders = ordersQ.data ?? [];
  const filtered = filter === "all" ? orders : orders.filter((o) => o.status === filter);
  const countFor = (f: string) =>
    f === "all" ? orders.length : orders.filter((o) => o.status === f).length;

  return (
    <div>
      <PageHeader
        title="Orders"
        description="Fulfillment control — track every order and advance its delivery status. Marking delivered issues the customer's tax invoice."
      />

      <div className="mb-4 flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => setFilter(f)}
            className={
              filter === f
                ? "rounded-lg bg-primary px-3 py-1.5 text-sm font-semibold text-primary-foreground"
                : "rounded-lg border border-border px-3 py-1.5 text-sm text-muted-foreground hover:text-foreground"
            }
          >
            {f === "all" ? "All" : (STATUS_LABELS[f] ?? f)} ({countFor(f)})
          </button>
        ))}
      </div>

      <QueryState isLoading={ordersQ.isLoading} error={ordersQ.error}>
        {filtered.length === 0 ? (
          <StatePanel title="No orders here" icon={<PackageCheck />}>
            {filter === "all"
              ? "Orders appear as customers complete checkout."
              : `No orders currently ${STATUS_LABELS[filter]?.toLowerCase() ?? filter}.`}
          </StatePanel>
        ) : (
          <div className="space-y-2.5">
            {filtered.map((order) => (
              <OrderRow key={order.id} order={order} />
            ))}
          </div>
        )}
      </QueryState>

      {ordersQ.isFetching && !ordersQ.isLoading && (
        <div className="mt-3 flex justify-center">
          <Spinner />
        </div>
      )}
    </div>
  );
}
