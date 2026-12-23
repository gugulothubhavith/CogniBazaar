"use client";

import { Check, Loader2, PackageCheck, X } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ApiError, apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { type ReturnRequest, returnStatusLabel } from "@/lib/data/use-returns";
import { cn } from "@/lib/utils";

/**
 * Returns and replacements for this seller's orders.
 *
 * Scoped server-side: `/returns/seller/mine` resolves the seller from the token
 * and filters to their own requests. Passing a seller id from the client would
 * let one merchant read — and decide — another's returns.
 *
 * "Mark refunded" is deliberately absent. A seller can approve, collect and
 * receive; moving money is the platform's ledger entry, and the API refuses it
 * from a seller regardless of what this page offers.
 */

const SELLER_MOVES: Record<string, { status: string; label: string; danger?: boolean }[]> = {
  requested: [
    { status: "approved", label: "Approve" },
    { status: "rejected", label: "Reject", danger: true },
  ],
  approved: [{ status: "in_transit", label: "Mark collected" }],
  in_transit: [{ status: "received", label: "Mark received" }],
  received: [{ status: "replaced", label: "Mark replaced" }],
};

export default function SellerReturnsPage() {
  const { isAuthed, ready } = useAuth();
  const [rows, setRows] = useState<ReturnRequest[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(() => {
    if (!ready || !isAuthed) return;
    apiFetch<ReturnRequest[]>("/api/returns/seller/mine")
      .then((data) => {
        setRows(data);
        setError(null);
      })
      .catch((e) => setError(e instanceof Error ? e.message : "Could not load returns"));
  }, [ready, isAuthed]);

  useEffect(load, [load]);

  async function move(id: string, status: string, note?: string) {
    setBusy(id);
    try {
      await apiFetch(`/api/returns/${id}/status`, { method: "POST", body: { status, note } });
      toast.success("Request updated");
      load();
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : "Could not update the request");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold">Returns &amp; replacements</h1>
        <p className="mt-1 text-muted-foreground">
          Requests raised against items you sold. Refunds are settled by CogniBazaar.
        </p>
      </div>

      {error && <p className="text-sm text-destructive">{error}</p>}

      {!rows && !error && (
        <div className="flex items-center gap-2 rounded-2xl border border-border bg-card/40 p-5 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" /> Loading…
        </div>
      )}

      {rows?.length === 0 && (
        <div className="rounded-2xl border border-dashed border-border bg-card/30 p-8 text-center">
          <PackageCheck className="mx-auto mb-3 size-8 text-primary" />
          <p className="font-medium">No return requests</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Requests against your items will appear here as soon as they are raised.
          </p>
        </div>
      )}

      <div className="space-y-3">
        {rows?.map((request) => {
          const moves = SELLER_MOVES[request.status] ?? [];
          const settled = moves.length === 0;
          return (
            <div key={request.id} className="rounded-2xl border border-border bg-card/40 p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant={settled ? "success" : "accent"}>
                      {returnStatusLabel(request.status)}
                    </Badge>
                    <span className="text-xs text-muted-foreground">
                      {request.type === "replacement" ? "Replacement" : "Refund"} ·{" "}
                      {request.reason.replace(/_/g, " ")}
                    </span>
                  </div>
                  <p className="mt-1.5 truncate font-medium">
                    {request.product?.title ?? "Item"}
                  </p>
                  {request.note && (
                    <p className="mt-1 text-sm text-muted-foreground">“{request.note}”</p>
                  )}
                  <p className="mt-1 text-xs text-muted-foreground">
                    Raised {new Date(request.createdAt).toLocaleDateString("en-IN")} · order{" "}
                    <span className="font-mono">{request.orderId.slice(0, 12)}</span>
                  </p>
                </div>

                {!settled && (
                  <div className="flex gap-2">
                    {moves.map((m) => (
                      <Button
                        key={m.status}
                        size="sm"
                        variant={m.danger ? "ghost" : "secondary"}
                        disabled={busy === request.id}
                        onClick={() => move(request.id, m.status)}
                        className={cn(m.danger && "text-destructive")}
                      >
                        {busy === request.id ? (
                          <Loader2 className="size-4 animate-spin" />
                        ) : m.danger ? (
                          <X className="size-4" />
                        ) : (
                          <Check className="size-4" />
                        )}
                        {m.label}
                      </Button>
                    ))}
                  </div>
                )}
              </div>

              {request.events.length > 0 && (
                <ol className="mt-3 space-y-1 border-t border-border pt-3">
                  {request.events.map((event) => (
                    <li key={event.id} className="flex gap-3 text-xs">
                      <span className="w-24 shrink-0 text-muted-foreground">
                        {new Date(event.createdAt).toLocaleDateString("en-IN", {
                          day: "numeric",
                          month: "short",
                        })}
                      </span>
                      <span className="min-w-0">
                        <span className="font-medium">{returnStatusLabel(event.status)}</span>
                        <span className="text-muted-foreground"> · {event.actorRole}</span>
                        {event.note && (
                          <span className="block text-muted-foreground">{event.note}</span>
                        )}
                      </span>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
