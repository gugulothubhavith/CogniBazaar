"use client";

import { Check, Loader2, PackageCheck, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { ProductImage } from "@/components/product/product-image";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ApiError, apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import {
  type SellerOrderApproval,
  useAcceptOrder,
  useRejectOrder,
  useSellerOrders,
} from "@/lib/data/use-seller";
import { formatINR } from "@/lib/utils";

const APPROVAL_BADGE: Record<SellerOrderApproval, "warning" | "success" | "destructive"> = {
  pending: "warning",
  accepted: "success",
  rejected: "destructive",
};

/** Live seller orders — pending orders get prominent Accept / Reject controls. */
export function SellerOrdersLive() {
  const { isAuthed, ready } = useAuth();
  const orders = useSellerOrders(undefined, ready && isAuthed);
  const accept = useAcceptOrder();
  const reject = useRejectOrder();
  const [rejecting, setRejecting] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const [marking, setMarking] = useState<string | null>(null);

  async function markDelivered(orderId: string) {
    setMarking(orderId);
    try {
      await apiFetch(`/api/orders/${orderId}/delivery/claim`, { method: "POST" });
      toast.success("Marked as delivered", {
        description: "The customer will be asked to confirm. Returns open once they do.",
      });
      orders.refetch();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Could not mark this delivered");
    } finally {
      setMarking(null);
    }
  }

  if (!ready || orders.isLoading) {
    return <div className="h-40 animate-pulse rounded-2xl border border-border bg-card/40" />;
  }
  if (orders.isError || !orders.data) {
    return (
      <p className="rounded-2xl border border-border bg-card/40 p-5 text-sm text-muted-foreground">
        Couldn't load orders. Make sure you're signed in and the API is running.
      </p>
    );
  }
  if (orders.data.length === 0) {
    return (
      <p className="rounded-2xl border border-border bg-card/40 p-5 text-sm text-muted-foreground">
        No orders yet.
      </p>
    );
  }

  const onAccept = async (id: string) => {
    try {
      await accept.mutateAsync(id);
      toast.success("Order accepted");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Couldn't accept order");
    }
  };

  const onReject = async (id: string) => {
    if (!reason.trim()) {
      toast.error("Please give a reason");
      return;
    }
    try {
      await reject.mutateAsync({ id, reason: reason.trim() });
      toast.success("Order rejected");
      setRejecting(null);
      setReason("");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Couldn't reject order");
    }
  };

  return (
    <div className="space-y-3">
      {orders.data.map((o) => (
        <div key={o.id} className="rounded-2xl border border-border bg-card/40 p-4">
          {/*
            The identity block declares how it shrinks, and the action group
            refuses to. Without that the order id — an unbreakable cuid — and the
            customer line were crushed into a ~30px ribbon eight lines tall on a
            phone whenever the row carried a wide action like "Mark delivered".
            `truncate` keeps the id on one line; the full value is in the title.
          */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0 flex-1 basis-48">
              <p className="truncate font-semibold" title={o.id}>
                {o.id}
              </p>
              <p className="truncate text-xs text-muted-foreground">
                {o.user?.name ? `${o.user.name} · ` : ""}
                {new Date(o.createdAt).toLocaleDateString("en-IN", {
                  day: "numeric",
                  month: "short",
                  year: "numeric",
                })}
              </p>
            </div>
            <div className="flex shrink-0 flex-wrap items-center gap-2">
              <span className="font-semibold">{formatINR(o.total)}</span>
              <Badge variant={APPROVAL_BADGE[o.approvalStatus]} className="capitalize">
                {o.approvalStatus}
              </Badge>
              {/* Marking delivered is a claim the customer then confirms. It is
                  not the seller unilaterally closing the order: the returns clock
                  starts on the customer's confirmation, so a premature mark
                  cannot eat into their window. */}
              {o.status !== "delivered" && o.status !== "cancelled" && (
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={marking === o.id}
                  onClick={() => markDelivered(o.id)}
                >
                  {marking === o.id ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <PackageCheck className="size-4" />
                  )}
                  Mark delivered
                </Button>
              )}
              {o.status === "delivered" && (
                <span className="text-xs text-muted-foreground">Awaiting customer confirmation</span>
              )}
            </div>
          </div>

          <div className="mt-3 space-y-1 border-t border-border pt-3 text-sm">
            {o.items.map((it, i) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: positional order line items
              <div key={i} className="flex items-center gap-2 text-muted-foreground">
                <span className="relative size-8 shrink-0 overflow-hidden rounded-md bg-secondary">
                  <ProductImage
                    src={it.image ?? undefined}
                    alt={it.title}
                    emoji={it.emoji}
                    gradient="bg-secondary"
                    emojiClass="text-sm"
                    sizes="32px"
                  />
                </span>
                <span className="flex-1 truncate">{it.title}</span>
                <span>
                  {it.qty} × {formatINR(it.price)}
                </span>
              </div>
            ))}
          </div>

          {o.approvalStatus === "pending" && (
            <div className="mt-3 border-t border-border pt-3">
              {rejecting === o.id ? (
                <div className="space-y-2">
                  <textarea
                    rows={2}
                    placeholder="Reason for rejection…"
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    className="w-full rounded-xl border border-input bg-secondary/40 px-3 py-2 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/25"
                  />
                  <div className="flex gap-2">
                    <Button size="sm" variant="destructive" disabled={reject.isPending} onClick={() => onReject(o.id)}>
                      Confirm reject
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        setRejecting(null);
                        setReason("");
                      }}
                    >
                      Cancel
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="flex gap-2">
                  <Button size="sm" variant="aurora" disabled={accept.isPending} onClick={() => onAccept(o.id)}>
                    <Check /> Accept
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => setRejecting(o.id)}>
                    <X /> Reject
                  </Button>
                </div>
              )}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
