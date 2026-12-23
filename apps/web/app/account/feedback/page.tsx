"use client";

import { Loader2, Send, Star } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ApiError, apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { cn } from "@/lib/utils";

const TOPICS = ["Bug report", "Feature request", "Pricing", "Delivery", "Seller experience", "Other"];
const INFO = [
  ["Terms, Policies & Licenses", "/legal"],
  ["Grievance Redressal", "/legal/grievance"],
  ["Privacy Policy", "/legal/privacy"],
  ["Browse FAQs", "/help/faqs"],
];

export default function FeedbackPage() {
  const { isAuthed, ready } = useAuth();
  const [topic, setTopic] = useState(TOPICS[0]);
  const [rating, setRating] = useState(0);
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);

  const submit = async () => {
    if (!ready) return;
    if (!isAuthed) {
      toast.error("Sign in to send feedback");
      return;
    }
    if (message.trim().length < 5) {
      toast.error("Please add a little more detail");
      return;
    }
    setSending(true);
    try {
      // Feedback lands in the real support queue alongside complaints.
      await apiFetch("/api/support/complaints", {
        method: "POST",
        body: {
          subject: `Feedback: ${topic}`,
          message: rating > 0 ? `Rating: ${rating}/5\n\n${message.trim()}` : message.trim(),
          category: "other",
          priority: "low",
        },
      });
      toast.success("Thanks — your feedback is with our team! 💜");
      setMessage("");
      setRating(0);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Couldn't send feedback — try again");
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold">Feedback & Information</h1>
        <p className="mt-1 text-muted-foreground">Help us make CogniBazaar better.</p>
      </div>

      <div className="rounded-2xl border border-border bg-card/40 p-6">
        <p className="mb-2 text-sm font-medium">Topic</p>
        <div className="mb-5 flex flex-wrap gap-2">
          {TOPICS.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTopic(t)}
              className={cn(
                "rounded-lg border px-3 py-1.5 text-sm transition",
                topic === t ? "border-primary bg-primary/10 text-primary" : "border-border hover:border-primary/40",
              )}
            >
              {t}
            </button>
          ))}
        </div>

        <p className="mb-2 text-sm font-medium">How was your experience?</p>
        <div className="mb-5 flex gap-1">
          {[1, 2, 3, 4, 5].map((i) => (
            <button key={i} type="button" onClick={() => setRating(i)} aria-label={`${i} stars`}>
              <Star
                className={cn("size-7 transition", i <= rating ? "fill-warning text-warning" : "text-muted-foreground")}
              />
            </button>
          ))}
        </div>

        <textarea
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          rows={5}
          placeholder="Tell us what's on your mind…"
          className="w-full rounded-xl border border-input bg-secondary/50 p-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-ring/30"
        />

        <Button className="mt-4" variant="aurora" onClick={submit} disabled={sending}>
          {sending ? <Loader2 className="animate-spin" /> : <Send />} Send feedback
        </Button>
      </div>

      <div className="rounded-2xl border border-border bg-card/40 p-6">
        <h2 className="mb-3 font-display text-lg font-bold">Information</h2>
        <div className="grid gap-2 sm:grid-cols-2">
          {INFO.map(([label, href]) => (
            <Link
              key={label}
              href={href}
              className="rounded-lg px-3 py-2 text-sm text-muted-foreground transition hover:bg-secondary hover:text-foreground"
            >
              {label} →
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
