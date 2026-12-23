import { Badge, Button } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { ApiError, api } from "@/lib/api";
import { cn } from "@/lib/cn";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, Loader2, Lock, Send } from "lucide-react";
import { useState } from "react";

/**
 * The conversation on a complaint.
 *
 * The queue previously showed a subject, a status and one "latest reply" string.
 * That is enough to close a complaint and nowhere near enough to answer one: an
 * operator could not see what the customer had already been told, or whether the
 * seller had replied at all, so replies contradicted each other and the same
 * question got asked twice.
 *
 * Internal notes are filtered **server-side** by the caller's role — this renders
 * whatever it is given, and never receives a note it is not entitled to.
 */
export function ComplaintThread({ complaintId }: { complaintId: string }) {
  const qc = useQueryClient();
  const toast = useToast();
  const [body, setBody] = useState("");
  const [internal, setInternal] = useState(false);
  const [escalateReason, setEscalateReason] = useState("");

  const threadQ = useQuery({
    queryKey: ["complaint-thread", complaintId],
    queryFn: () => api.complaintThread(complaintId),
  });

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["complaint-thread", complaintId] });
    qc.invalidateQueries({ queryKey: ["complaints"] });
    qc.invalidateQueries({ queryKey: ["complaint-stats"] });
  };
  const onError = (e: unknown) =>
    toast.error(e instanceof ApiError ? e.message : "Something went wrong");

  const reply = useMutation({
    mutationFn: () => api.replyComplaint(complaintId, body.trim(), internal),
    onSuccess: () => {
      toast.success(internal ? "Internal note added." : "Reply sent.");
      setBody("");
      invalidate();
    },
    onError,
  });

  const escalate = useMutation({
    mutationFn: () => api.escalateComplaint(complaintId, escalateReason.trim()),
    onSuccess: () => {
      toast.success("Escalated to the platform.");
      setEscalateReason("");
      invalidate();
    },
    onError,
  });

  if (threadQ.isLoading) {
    return (
      <p className="flex items-center gap-2 p-3 text-sm text-muted-foreground">
        <Loader2 className="size-4 animate-spin" /> Loading conversation…
      </p>
    );
  }
  if (threadQ.error || !threadQ.data) {
    return <p className="p-3 text-sm text-destructive">Could not load the conversation.</p>;
  }

  const { complaint, messages } = threadQ.data;
  const sla = complaint.sla;

  return (
    <div className="space-y-3 border-t border-border pt-3">
      {/* SLA first: whether this is late is the thing that changes what an
          operator does next. */}
      {sla && (
        <p
          className={cn(
            "inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-medium",
            sla.state === "breached"
              ? "bg-destructive/15 text-destructive"
              : sla.state === "at_risk"
                ? "bg-amber-500/15 text-amber-400"
                : "bg-emerald-500/15 text-emerald-400",
          )}
        >
          <AlertTriangle className="size-3.5" />
          SLA {sla.state.replace(/_/g, " ")}
          {typeof sla.hoursRemaining === "number" && ` · ${sla.hoursRemaining}h`}
        </p>
      )}

      <ol className="space-y-2">
        {messages.map((m) => (
          <li
            key={m.id}
            className={cn(
              "rounded-xl border p-3 text-sm",
              m.isSystem
                ? "border-border bg-secondary/20 text-muted-foreground"
                : m.isInternal
                  ? "border-amber-500/30 bg-amber-500/5"
                  : m.authorRole === "customer"
                    ? "border-border bg-card"
                    : "border-primary/30 bg-primary/5",
            )}
          >
            <p className="mb-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              <span className="font-medium text-foreground">{m.authorName}</span>
              <Badge tone="muted">{m.authorRole}</Badge>
              {m.isInternal && (
                <span className="inline-flex items-center gap-1 text-amber-400">
                  <Lock className="size-3" /> internal
                </span>
              )}
              <span>{new Date(m.createdAt).toLocaleString()}</span>
            </p>
            <p className="whitespace-pre-wrap">{m.body}</p>
          </li>
        ))}
        {messages.length === 0 && (
          <li className="text-sm text-muted-foreground">No messages yet.</li>
        )}
      </ol>

      <div className="space-y-2">
        <textarea
          value={body}
          onChange={(e) => setBody(e.target.value)}
          rows={3}
          placeholder={internal ? "Internal note — the customer never sees this" : "Reply to the customer"}
          className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
        />
        <div className="flex flex-wrap items-center gap-3">
          <Button
            size="sm"
            disabled={reply.isPending || body.trim().length < 2}
            onClick={() => reply.mutate()}
          >
            {reply.isPending ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
            {internal ? "Add note" : "Send reply"}
          </Button>
          {/* A checkbox rather than a second button: the distinction between a
              reply and a private note is one a tired operator must not get wrong,
              and the placeholder above changes to match. */}
          <label className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
            <input
              type="checkbox"
              checked={internal}
              onChange={(e) => setInternal(e.target.checked)}
              className="size-3.5 accent-amber-500"
            />
            Internal note only
          </label>
        </div>
      </div>

      {/* Escalation is for a seller-handled complaint the seller has not
          resolved — the third leg of the triangle. */}
      {complaint.target === "seller" && !complaint.escalatedAt && (
        <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3">
          <input
            value={escalateReason}
            onChange={(e) => setEscalateReason(e.target.value)}
            placeholder="Why is this being taken over from the seller?"
            className="min-w-0 flex-1 rounded-lg border border-border bg-background px-3 py-1.5 text-xs"
          />
          <Button
            size="sm"
            variant="ghost"
            disabled={escalate.isPending || escalateReason.trim().length < 3}
            onClick={() => escalate.mutate()}
          >
            Escalate to platform
          </Button>
        </div>
      )}
      {complaint.escalatedAt && (
        <p className="text-xs text-amber-400">
          Escalated {new Date(complaint.escalatedAt).toLocaleString()}
          {complaint.escalatedReason ? ` — ${complaint.escalatedReason}` : ""}
        </p>
      )}
    </div>
  );
}
