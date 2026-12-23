"use client";

import { Download, Loader2, PackageCheck, PackageOpen, RotateCcw, Truck } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { DocumentDownloads } from "@/components/account/document-downloads";
import { ReturnDialog } from "@/components/account/return-dialog";
import { OrderTracker } from "@/components/account/order-tracker";
import { ProductImage } from "@/components/product/product-image";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { apiFetch, type EnterpriseDoc, listMyDocuments, openDocumentPdf } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { ORDER_STAGES, type OrderStatus } from "@/lib/data/account";
import { useProductEligibility } from "@/lib/data/use-returns";
import { formatINR } from "@/lib/utils";

type ApiOrderItem = {
  id: string;
  productId: string;
  title: string;
  emoji: string;
  /** Snapshotted at purchase; null on rows placed before the column existed. */
  image: string | null;
  price: number;
  qty: number;
};

type ApiOrder = {
  id: string;
  total: number;
  status: string;
  approvalStatus: string;
  trackingId: string | null;
  courier: string | null;
  createdAt: string;
  /** Seller's claim; the customer confirms it below. */
  deliveryClaimedAt?: string | null;
  deliveryConfirmedAt?: string | null;
  items: ApiOrderItem[];
};

export default function OrdersPage() {
  const { isAuthed, ready } = useAuth();
  const [orders, setOrders] = useState<ApiOrder[] | null>(null);
  const [invoiceByOrder, setInvoiceByOrder] = useState<Map<string, EnterpriseDoc>>(new Map());
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<string | null>(null);

  async function confirmDelivery(orderId: string) {
    setConfirming(orderId);
    try {
      await apiFetch(`/api/orders/${orderId}/delivery/confirm`, { method: "POST" });
      // Refetch rather than patching local state: the confirmation also opens
      // the return window, and that eligibility is decided server-side.
      const fresh = await apiFetch<ApiOrder[]>("/api/orders");
      setOrders(fresh);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not confirm delivery");
    } finally {
      setConfirming(null);
    }
  }

  useEffect(() => {
    if (!ready) return;
    if (!isAuthed) {
      setOrders([]);
      return;
    }
    apiFetch<ApiOrder[]>("/api/orders")
      .then(setOrders)
      .catch((e) => setError(e instanceof Error ? e.message : "Could not load orders"));
    listMyDocuments()
      .then((docs) => {
        const map = new Map<string, EnterpriseDoc>();
        for (const d of docs) {
          if (d.type === "customer_invoice" && d.orderId) map.set(d.orderId, d);
        }
        setInvoiceByOrder(map);
      })
      .catch(() => {
        // Invoice mapping is best-effort; buttons stay disabled without it.
      });
  }, [ready, isAuthed]);

  async function downloadInvoice(orderId: string) {
    const doc = invoiceByOrder.get(orderId);
    if (!doc) return;
    setBusy(orderId);
    try {
      await openDocumentPdf(doc.id);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Invoice download failed");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold">My Orders</h1>
        <p className="mt-1 text-muted-foreground">Track, return, or buy again.</p>
      </div>

      <DocumentDownloads />

      {error ? <p className="text-sm text-destructive">{error}</p> : null}

      {!ready || (isAuthed && orders === null) ? (
        <div className="flex items-center gap-2 rounded-2xl border border-border bg-card/40 p-5 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" /> Loading your orders…
        </div>
      ) : !isAuthed ? (
        <div className="rounded-2xl border border-dashed border-border bg-card/30 p-8 text-center">
          <p className="text-muted-foreground">Sign in to view your orders.</p>
          <Button asChild className="mt-4">
            <Link href="/login">Sign in</Link>
          </Button>
        </div>
      ) : orders && orders.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-card/30 p-8 text-center">
          <PackageOpen className="mx-auto mb-3 size-8 text-primary" />
          <p className="font-medium">No orders yet</p>
          <p className="mt-1 text-sm text-muted-foreground">
            When you place an order it will show up here with live tracking and invoices.
          </p>
          <Button asChild className="mt-4">
            <Link href="/">Start shopping</Link>
          </Button>
        </div>
      ) : (
        <div className="space-y-4">
          {(orders ?? []).map((o) => {
            const cancelled = o.status === "cancelled";
            const stageLabel = cancelled
              ? "Cancelled"
              : (ORDER_STAGES.find((s) => s.key === o.status)?.label ?? "Processing");
            const delivered = o.status === "delivered";
            const invoice = invoiceByOrder.get(o.id);
            const placed = new Date(o.createdAt).toLocaleDateString("en-IN", {
              day: "numeric",
              month: "short",
              year: "numeric",
            });
            const firstProductId = o.items[0]?.productId;
            return (
              <div key={o.id} className="overflow-hidden rounded-2xl border border-border bg-card/40">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-secondary/30 px-4 py-3 sm:px-5">
                  {/* gap-x-4 on mobile: at 375px, three label/value pairs plus
                      6-unit gaps wrapped raggedly and pushed the status badge onto
                      its own line. */}
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm sm:gap-x-6">
                    <div>
                      <p className="text-xs text-muted-foreground">Order</p>
                      <p className="font-semibold">{o.trackingId ?? o.id.slice(0, 12)}</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Placed</p>
                      <p className="font-semibold">{placed}</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Total</p>
                      <p className="font-semibold">{formatINR(o.total)}</p>
                    </div>
                  </div>
                  <Badge variant={delivered ? "success" : cancelled ? "destructive" : "accent"}>
                    {stageLabel}
                  </Badge>
                </div>

                <div className="p-4 sm:p-5">
                  <div className="space-y-3">
                    {o.items.map((it) => (
                      <div key={it.id} className="flex items-center gap-3 sm:gap-4">
                        <Link
                          href={`/product/${it.productId}`}
                          className="relative size-14 shrink-0 overflow-hidden rounded-xl bg-secondary"
                        >
                          <ProductImage
                            src={it.image ?? undefined}
                            alt={it.title}
                            emoji={it.emoji}
                            gradient="bg-secondary"
                            emojiClass="text-2xl"
                            sizes="56px"
                          />
                        </Link>
                        <div className="min-w-0 flex-1">
                          {/* `block` is load-bearing: an <a> is display:inline by
                              default, and overflow/text-overflow do not apply to
                              inline elements — so `truncate` alone did nothing and
                              a long product title overflowed the row instead of
                              ellipsing, squeezing the price on a narrow screen. */}
                          <Link
                            href={`/product/${it.productId}`}
                            className="block truncate font-medium hover:text-primary hover:underline"
                          >
                            {it.title}
                          </Link>
                          <p className="text-sm text-muted-foreground">Qty {it.qty}</p>
                        </div>
                        {/* shrink-0 so the amount never wraps mid-number. */}
                        <p className="shrink-0 font-semibold">{formatINR(it.price)}</p>
                      </div>
                    ))}
                  </div>

                  {/* The seller says it arrived; the customer says whether it
                      did. Until this is confirmed the returns window has not
                      started — a premature mark by the seller must not eat into
                      the time the customer has to send something back. */}
                  {o.deliveryClaimedAt && !o.deliveryConfirmedAt && (
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/30 bg-primary/5 p-3">
                      <p className="min-w-0 text-sm">
                        <span className="font-medium">The seller marked this delivered.</span>{" "}
                        <span className="text-muted-foreground">
                          Confirm it arrived to start your return window.
                        </span>
                      </p>
                      <Button
                        size="sm"
                        disabled={confirming === o.id}
                        onClick={() => confirmDelivery(o.id)}
                      >
                        {confirming === o.id ? (
                          <Loader2 className="size-4 animate-spin" />
                        ) : (
                          <PackageCheck className="size-4" />
                        )}
                        It arrived
                      </Button>
                    </div>
                  )}

                  {/* Returns live per item, not per order: an order of three
                      things may need one of them sent back. Only offered once
                      delivered — the server refuses anything earlier, and an
                      option that always errors is worse than none. */}
                  {delivered && (
                    <div className="mt-3 space-y-2">
                      {o.items.map((it) => (
                        <ItemReturnAction key={`ret-${it.id}`} productId={it.productId} title={it.title} />
                      ))}
                    </div>
                  )}

                  {!cancelled && (
                    <div className="my-5">
                      <OrderTracker status={o.status as OrderStatus} />
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-secondary/30 p-3 text-sm">
                    {/* min-w-0 + wrap: "CogniShip Express · CB1234567890" is wider
                        than a 375px card, and an inline-flex row with no min-w-0
                        cannot shrink, so the tracking id pushed out of the card. */}
                    <p className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5">
                      <Truck className="size-4 shrink-0 text-primary" />
                      <span className="font-medium">{o.courier ?? "CogniShip Express"}</span>
                      {o.trackingId ? (
                        <span className="truncate text-muted-foreground">· {o.trackingId}</span>
                      ) : null}
                    </p>
                    {/* Buttons stay on one line together and wrap as a unit. */}
                    <div className="flex shrink-0 gap-2">
                      {firstProductId ? (
                        <Button size="sm" variant="secondary" asChild>
                          <Link href={`/product/${firstProductId}`}>
                            <RotateCcw className="size-4" /> Buy again
                          </Link>
                        </Button>
                      ) : null}
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={!invoice || busy === o.id}
                        title={invoice ? "Download invoice PDF" : "Invoice not generated yet"}
                        onClick={() => downloadInvoice(o.id)}
                      >
                        {busy === o.id ? (
                          <Loader2 className="size-4 animate-spin" />
                        ) : (
                          <Download className="size-4" />
                        )}
                        Invoice
                      </Button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/**
 * The return/replace control for one purchased line.
 *
 * Eligibility comes from the API, which knows the policy window, the category
 * exclusions and whether a request is already open. Nothing is decided here —
 * a second opinion computed in the browser would drift from the server's, and
 * the customer would be shown the wrong one.
 */
function ItemReturnAction({ productId, title }: { productId: string; title: string }) {
  const { data } = useProductEligibility(productId, true);
  if (!data?.purchased) return null;

  // The eligibility endpoint answers per *order line*, since the same product
  // may have been bought more than once with different outcomes.
  const item = data.items.find((i) => i.orderStatus === "delivered") ?? data.items[0];
  if (!item) return null;

  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-secondary/20 px-3 py-2">
      <span className="min-w-0 flex-1 truncate text-xs text-muted-foreground">{title}</span>
      <ReturnDialog item={item} />
    </div>
  );
}
