"use client";

import { Send } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useReplyComplaint, useSellerComplaints } from "@/lib/data/use-seller";

/** Live seller complaints — shows the buyer message + a reply box. */
export function SellerComplaintsLive() {
  const { isAuthed, ready } = useAuth();
  const complaints = useSellerComplaints(ready && isAuthed);
  const reply = useReplyComplaint();
  const [drafts, setDrafts] = useState<Record<string, string>>({});

  if (!ready || complaints.isLoading) {
    return <div className="h-40 animate-pulse rounded-2xl border border-border bg-card/40" />;
  }
  if (complaints.isError || !complaints.data) {
    return (
      <p className="rounded-2xl border border-border bg-card/40 p-5 text-sm text-muted-foreground">
        Couldn't load complaints. Make sure you're signed in and the API is running.
      </p>
    );
  }
  if (complaints.data.length === 0) {
    return (
      <p className="rounded-2xl border border-border bg-card/40 p-5 text-sm text-muted-foreground">
        No complaints — nice work! 🎉
      </p>
    );
  }

  const send = async (id: string) => {
    const message = (drafts[id] ?? "").trim();
    if (!message) {
      toast.error("Write a reply first");
      return;
    }
    try {
      await reply.mutateAsync({ id, message });
      toast.success("Reply sent");
      setDrafts((d) => ({ ...d, [id]: "" }));
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Couldn't send reply");
    }
  };

  return (
    <div className="space-y-3">
      {complaints.data.map((c) => (
        <div key={c.id} className="rounded-2xl border border-border bg-card/40 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-semibold">{c.subject}</p>
            <div className="flex items-center gap-2">
              <Badge variant="outline" className="capitalize">
                {c.priority}
              </Badge>
              <Badge variant="outline" className="capitalize">
                {c.status}
              </Badge>
            </div>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            {c.buyerName ? `${c.buyerName} · ` : ""}
            {c.category} ·{" "}
            {new Date(c.createdAt).toLocaleDateString("en-IN", {
              day: "numeric",
              month: "short",
              year: "numeric",
            })}
          </p>
          <p className="mt-2 rounded-xl border border-border bg-secondary/30 p-3 text-sm">{c.message}</p>

          {c.sellerResponse ? (
            <div className="mt-2 rounded-xl border border-primary/30 bg-primary/5 p-3 text-sm">
              <p className="mb-1 text-xs font-semibold text-primary">Your reply</p>
              {c.sellerResponse}
            </div>
          ) : (
            <div className="mt-3 space-y-2">
              <textarea
                rows={2}
                placeholder="Reply to the customer…"
                value={drafts[c.id] ?? ""}
                onChange={(e) => setDrafts((d) => ({ ...d, [c.id]: e.target.value }))}
                className="w-full rounded-xl border border-input bg-secondary/40 px-3 py-2 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/25"
              />
              <Button size="sm" variant="aurora" disabled={reply.isPending} onClick={() => send(c.id)}>
                <Send /> Send reply
              </Button>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
