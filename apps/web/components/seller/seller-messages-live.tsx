"use client";

import { Lock, Send } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useSellerMessages, useSendSellerMessage } from "@/lib/data/use-seller";
import { cn } from "@/lib/utils";

const time = (d: string) =>
  new Date(d).toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });

/** Seller's message thread with the admin. Admin can always message; the seller
 *  can only reply once chat has been enabled (per-seller or globally). */
export function SellerMessagesLive() {
  const { isAuthed, ready } = useAuth();
  const thread = useSellerMessages(ready && isAuthed);
  const send = useSendSellerMessage();
  const [draft, setDraft] = useState("");

  if (!ready || thread.isLoading) {
    return <div className="h-60 animate-pulse rounded-2xl border border-border bg-card/40" />;
  }
  if (thread.isError || !thread.data) {
    return (
      <p className="rounded-2xl border border-border bg-card/40 p-5 text-sm text-muted-foreground">
        Couldn't load messages. Make sure you're signed in and the API is running.
      </p>
    );
  }

  const { canReply, messages } = thread.data;

  const submit = async () => {
    const body = draft.trim();
    if (!body) return;
    try {
      await send.mutateAsync(body);
      setDraft("");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Couldn't send message");
    }
  };

  return (
    <div className="rounded-2xl border border-border bg-card/40">
      <div className="max-h-[55vh] space-y-3 overflow-auto p-4">
        {messages.length === 0 ? (
          <p className="py-10 text-center text-sm text-muted-foreground">
            No messages yet. The CogniBazaar team will reach out here.
          </p>
        ) : (
          messages.map((m) => {
            const mine = m.sender === "seller";
            return (
              <div key={m.id} className={cn("flex", mine ? "justify-end" : "justify-start")}>
                <div
                  className={cn(
                    "max-w-[80%] rounded-2xl px-3.5 py-2 text-sm",
                    mine ? "bg-primary text-primary-foreground" : "bg-secondary text-foreground",
                  )}
                >
                  {m.kind === "notice" && (
                    <span className="mb-0.5 block text-[10px] font-bold uppercase tracking-wide opacity-80">
                      Notice from admin
                    </span>
                  )}
                  <p className="whitespace-pre-wrap">{m.body}</p>
                  <p className={cn("mt-1 text-[10px] opacity-70", mine ? "text-right" : "")}>
                    {m.sender === "admin" ? "Admin" : "You"} · {time(m.createdAt)}
                  </p>
                </div>
              </div>
            );
          })
        )}
      </div>

      <div className="border-t border-border p-3">
        {canReply ? (
          <div className="flex items-end gap-2">
            <textarea
              rows={2}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Write a reply to the admin…"
              className="flex-1 rounded-xl border border-input bg-secondary/40 px-3 py-2 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/25"
            />
            <button
              type="button"
              onClick={submit}
              disabled={send.isPending || draft.trim().length === 0}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-aurora px-4 text-sm font-semibold text-white disabled:opacity-50"
            >
              <Send className="size-4" /> Send
            </button>
          </div>
        ) : (
          <p className="flex items-center justify-center gap-2 py-2 text-center text-xs text-muted-foreground">
            <Lock className="size-3.5" />
            Replies are turned off. You'll be able to reply once an admin enables chat for your store.
          </p>
        )}
      </div>
    </div>
  );
}
