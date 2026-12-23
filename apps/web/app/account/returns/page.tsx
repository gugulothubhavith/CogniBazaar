"use client";

import { Check, Loader2, PackageX, RotateCcw, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { ProductImage } from "@/components/product/product-image";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ApiError } from "@/lib/api";
import {
  RETURN_TIMELINE,
  type ReturnRequest,
  cancelReturn,
  returnStatusLabel,
  useMyReturns,
} from "@/lib/data/use-returns";
import { cn, formatINR } from "@/lib/utils";

/**
 * Returns and replacements the customer has raised.
 *
 * The status column says where a request is; the event trail says how it got
 * there. Both are shown, because "Requested" on its own tells someone chasing a
 * refund nothing about whether anyone has looked at it.
 */
export default function ReturnsPage() {
  const { data, loading, error, reload } = useMyReturns();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="inline-flex items-center gap-2 font-display text-3xl font-bold">
          <RotateCcw className="size-7 text-primary" /> Returns &amp; replacements
        </h1>
        <p className="mt-1 text-muted-foreground">
          Every request you have raised, and where each one has got to.
        </p>
      </div>

      {loading && (
        <div className="flex items-center gap-2 rounded-2xl border border-border bg-card/40 p-5 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" /> Loading your requests…
        </div>
      )}

      {error && !loading && (
        <div className="rounded-2xl border border-destructive/40 bg-destructive/10 p-5 text-sm">
          {error}
        </div>
      )}

      {!loading && !error && data?.length === 0 && (
        <div className="rounded-2xl border border-border bg-card/40 p-8 text-center">
          <PackageX className="mx-auto size-8 text-muted-foreground" />
          <p className="mt-3 font-medium">No returns yet</p>
          <p className="mt-1 text-sm text-muted-foreground">
            You can start one from a delivered item in your orders.
          </p>
          <Button asChild variant="secondary" className="mt-4">
            <a href="/account/orders">Go to orders</a>
          </Button>
        </div>
      )}

      <div className="space-y-4">
        {data?.map((request) => (
          <ReturnCard key={request.id} request={request} onChanged={reload} />
        ))}
      </div>
    </div>
  );
}

function ReturnCard({ request, onChanged }: { request: ReturnRequest; onChanged: () => void }) {
  const [busy, setBusy] = useState(false);

  const settled = ["refunded", "replaced", "rejected", "cancelled"].includes(request.status);
  const rejected = request.status === "rejected" || request.status === "cancelled";
  const stageIndex = RETURN_TIMELINE.indexOf(request.status as (typeof RETURN_TIMELINE)[number]);

  async function withdraw() {
    setBusy(true);
    try {
      await cancelReturn(request.id);
      toast.success("Request withdrawn");
      onChanged();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Could not withdraw the request");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-card/40">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-secondary/30 px-4 py-3">
        <div className="flex min-w-0 items-center gap-3">
          <div className="relative size-12 shrink-0 overflow-hidden rounded-xl bg-secondary">
            <ProductImage
              src={firstImage(request.product?.images)}
              alt={request.product?.title ?? "Item"}
              emoji={request.product?.emoji ?? "📦"}
              gradient="bg-secondary"
              sizes="48px"
            />
          </div>
          <div className="min-w-0">
            <p className="truncate font-medium">{request.product?.title ?? "Item"}</p>
            <p className="text-xs text-muted-foreground">
              {request.type === "replacement" ? "Replacement" : "Refund"} ·{" "}
              {request.reason.replace(/_/g, " ")}
            </p>
          </div>
        </div>
        <Badge variant={rejected ? "destructive" : settled ? "success" : "accent"}>
          {returnStatusLabel(request.status)}
        </Badge>
      </div>

      <div className="space-y-4 p-4">
        {/* Progress. Hidden for a request that ended early, where a four-step
            bar showing one filled dot would misrepresent what happened. */}
        {!rejected && (
          <ol className="flex flex-col sm:flex-row sm:items-start">
            {RETURN_TIMELINE.map((stage, i) => {
              const done = stageIndex >= i || settled;
              const isLast = i === RETURN_TIMELINE.length - 1;
              return (
                <li key={stage} className="flex flex-1 items-center gap-3 sm:flex-col sm:items-start">
                  <div className="flex items-center gap-3 sm:w-full">
                    <span
                      className={cn(
                        "grid size-6 shrink-0 place-items-center rounded-full border-2 text-[10px] font-bold",
                        done
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border text-muted-foreground",
                      )}
                    >
                      {done ? <Check className="size-3" /> : i + 1}
                    </span>
                    {!isLast && (
                      <span
                        aria-hidden="true"
                        className={cn(
                          "hidden h-0.5 flex-1 rounded-full sm:block",
                          stageIndex > i || settled ? "bg-primary" : "bg-border",
                        )}
                      />
                    )}
                  </div>
                  <span
                    className={cn(
                      "text-xs sm:mt-1.5",
                      done ? "text-foreground" : "text-muted-foreground",
                    )}
                  >
                    {returnStatusLabel(stage)}
                  </span>
                </li>
              );
            })}
          </ol>
        )}

        {request.decisionNote && (
          <p className="rounded-xl border border-border bg-secondary/30 px-3 py-2 text-sm">
            <span className="font-medium">From the reviewer: </span>
            {request.decisionNote}
          </p>
        )}

        {request.refundedAt && request.refundAmount != null && (
          <p className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-300">
            {formatINR(request.refundAmount)} refunded on{" "}
            {new Date(request.refundedAt).toLocaleDateString("en-IN")}
          </p>
        )}

        {/* The trail. This is what someone chasing a refund actually wants: not
            "Requested", but who did what and when. */}
        {request.events.length > 0 && (
          <ul className="space-y-2 border-t border-border pt-3">
            {request.events.map((event) => (
              <li key={event.id} className="flex gap-3 text-sm">
                <span className="w-28 shrink-0 text-xs text-muted-foreground">
                  {new Date(event.createdAt).toLocaleDateString("en-IN", {
                    day: "numeric",
                    month: "short",
                  })}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="font-medium">{returnStatusLabel(event.status)}</span>
                  <span className="text-muted-foreground">
                    {" "}
                    · {event.actorRole === "customer" ? "you" : event.actorRole}
                  </span>
                  {event.note && <span className="block text-muted-foreground">{event.note}</span>}
                </span>
              </li>
            ))}
          </ul>
        )}

        {/* Withdrawing is the only move a customer has; approving or rejecting
            is not theirs to make, and the API enforces that too. */}
        {!settled && (
          <Button variant="ghost" size="sm" onClick={withdraw} disabled={busy}>
            {busy ? <Loader2 className="size-4 animate-spin" /> : <X className="size-4" />}
            Withdraw request
          </Button>
        )}
      </div>
    </div>
  );
}

/** First entry of the stored JSON image array, if there is one. */
function firstImage(images: string | undefined): string | undefined {
  if (!images) return undefined;
  try {
    const parsed = JSON.parse(images);
    return Array.isArray(parsed) && typeof parsed[0] === "string" ? parsed[0] : undefined;
  } catch {
    return undefined;
  }
}
