import { PageHeader, QueryState } from "@/components/page";
import { Badge, Button, Card, Select } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { ApiError, api } from "@/lib/api";
import { cn } from "@/lib/cn";
import type { ReturnRequest, ReturnStatus } from "@/lib/types";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, PackageCheck, X } from "lucide-react";
import { useState } from "react";

/**
 * Returns and replacements queue.
 *
 * Each row shows where a request is *and* how it got there. The status alone is
 * not enough to act on: "requested" three days ago with no events is a different
 * situation from "requested" an hour ago, and only the trail distinguishes them.
 *
 * The moves offered per row come from the server's transition table
 * (`returns-policy.ts`) — the buttons here mirror it rather than defining it, so
 * a rule change lands in one place. The API rejects anything invalid regardless.
 */

const STATUSES: { value: string; label: string }[] = [
  { value: "", label: "All statuses" },
  { value: "requested", label: "Requested" },
  { value: "approved", label: "Approved" },
  { value: "in_transit", label: "On its way back" },
  { value: "received", label: "Received" },
  { value: "refunded", label: "Refunded" },
  { value: "replaced", label: "Replaced" },
  { value: "rejected", label: "Rejected" },
  { value: "cancelled", label: "Cancelled" },
];

/** Which moves an operator may make from each state. Mirrors the API's table. */
const NEXT_MOVES: Record<string, { status: ReturnStatus; label: string; tone?: "danger" }[]> = {
  requested: [
    { status: "approved", label: "Approve" },
    { status: "rejected", label: "Reject", tone: "danger" },
  ],
  approved: [{ status: "in_transit", label: "Mark collected" }],
  in_transit: [{ status: "received", label: "Mark received" }],
  received: [
    { status: "refunded", label: "Mark refunded" },
    { status: "replaced", label: "Mark replaced" },
  ],
};

export function ReturnsPage() {
  const qc = useQueryClient();
  const toast = useToast();
  const [status, setStatus] = useState("");

  const returnsQ = useQuery({
    queryKey: ["returns", status],
    queryFn: () => api.returns(status || undefined),
  });
  const policyQ = useQuery({ queryKey: ["returns-policy"], queryFn: api.returnsPolicy });

  const move = useMutation({
    mutationFn: ({ id, to, note }: { id: string; to: ReturnStatus; note?: string }) =>
      api.transitionReturn(id, to, note),
    onSuccess: () => {
      toast.success("Request updated.");
      qc.invalidateQueries({ queryKey: ["returns"] });
    },
    onError: (e: unknown) =>
      toast.error(e instanceof ApiError ? e.message : "Could not update the request"),
  });

  const rows = returnsQ.data ?? [];
  const policy = policyQ.data;

  return (
    <div>
      <PageHeader
        title="Returns & replacements"
        description="Requests to send an item back, for a refund or an exchange."
        actions={
          <Select value={status} onChange={(e) => setStatus(e.target.value)} className="w-48">
            {STATUSES.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </Select>
        }
      />

      {policy && (
        <Card className="mb-5 p-4 text-sm">
          <p className="font-medium">Active policy</p>
          <p className="mt-1 text-muted-foreground">
            Returns open for {policy.returnWindowDays} days after delivery, replacements for{" "}
            {policy.replacementWindowDays}. Not returnable:{" "}
            {policy.nonReturnableCategories.join(", ") || "none"}. Always accepted regardless of the
            window: {policy.alwaysAcceptedReasons.join(", ")}.
          </p>
        </Card>
      )}

      <QueryState isLoading={returnsQ.isLoading} error={returnsQ.error}>
        {rows.length === 0 ? (
          <Card className="p-8 text-center text-sm text-muted-foreground">
            <PackageCheck className="mx-auto mb-2 size-6" />
            No requests{status ? " with that status" : ""}.
          </Card>
        ) : (
          <div className="space-y-3">
            {rows.map((request) => (
              <ReturnRow
                key={request.id}
                request={request}
                busy={move.isPending}
                onMove={(to, note) => move.mutate({ id: request.id, to, note })}
              />
            ))}
          </div>
        )}
      </QueryState>
    </div>
  );
}

function ReturnRow({
  request,
  busy,
  onMove,
}: {
  request: ReturnRequest;
  busy: boolean;
  onMove: (to: ReturnStatus, note?: string) => void;
}) {
  const [note, setNote] = useState("");
  const moves = NEXT_MOVES[request.status] ?? [];
  const settled = moves.length === 0;

  return (
    <Card className="p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Badge>{request.type === "replacement" ? "Replacement" : "Refund"}</Badge>
            <Badge
              tone={
                request.status === "rejected" || request.status === "cancelled"
                  ? "destructive"
                  : settled
                    ? "success"
                    : "accent"
              }
            >
              {request.status.replace(/_/g, " ")}
            </Badge>
            <span className="text-xs text-muted-foreground">
              {request.reason.replace(/_/g, " ")}
            </span>
          </div>
          <p className="mt-1.5 truncate font-medium">{request.product?.title ?? request.productId}</p>
          {request.note && (
            <p className="mt-1 text-sm text-muted-foreground">“{request.note}”</p>
          )}
          <p className="mt-1 text-xs text-muted-foreground">
            Raised {new Date(request.createdAt).toLocaleString()} · order{" "}
            <span className="font-mono">{request.orderId.slice(0, 12)}</span>
            {/* The window that applied when it was raised, not today's policy —
                the request stores its own snapshot for exactly this reason. */}
            {request.windowEndsAt && (
              <> · window closed {new Date(request.windowEndsAt).toLocaleDateString()}</>
            )}
          </p>
        </div>

        {!settled && (
          <div className="flex flex-col items-end gap-2">
            <input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Note (shown to the customer)"
              className="w-56 rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs"
            />
            <div className="flex gap-2">
              {moves.map((m) => (
                <Button
                  key={m.status}
                  size="sm"
                  variant={m.tone === "danger" ? "ghost" : "aurora"}
                  disabled={busy}
                  onClick={() => onMove(m.status, note.trim() || undefined)}
                  className={cn(m.tone === "danger" && "text-destructive")}
                >
                  {m.tone === "danger" ? <X className="size-4" /> : <Check className="size-4" />}
                  {m.label}
                </Button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* The trail. Without it the queue shows a status with no idea whether
          anyone has looked at it, or how long it has been sitting. */}
      {request.events.length > 0 && (
        <ol className="mt-3 space-y-1 border-t border-border pt-3">
          {request.events.map((event) => (
            <li key={event.id} className="flex gap-3 text-xs">
              <span className="w-32 shrink-0 text-muted-foreground">
                {new Date(event.createdAt).toLocaleString()}
              </span>
              <span className="min-w-0">
                <span className="font-medium">{event.status.replace(/_/g, " ")}</span>
                <span className="text-muted-foreground"> · {event.actorRole}</span>
                {event.note && <span className="block text-muted-foreground">{event.note}</span>}
              </span>
            </li>
          ))}
        </ol>
      )}
    </Card>
  );
}

export default ReturnsPage;
