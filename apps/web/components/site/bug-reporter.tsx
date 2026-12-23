"use client";

import { AlertTriangle, Bug, Check, ChevronDown, Loader2, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Select } from "@/components/ui/select";
import { API } from "@/lib/api";
import { getToken } from "@/lib/api";
import { installConsoleCapture, pageContext, recentErrors } from "@/lib/console-capture";

/**
 * Report-a-bug widget, available on every page.
 *
 * The old flow filed into the complaints queue with a topic of "Bug report",
 * so engineering bugs queued behind refund requests and arrived with no URL, no
 * browser and no way to reproduce. This captures the context automatically and
 * files into its own triage queue.
 */

const AREAS = [
  ["checkout", "Checkout or payment"],
  ["search", "Search or browsing"],
  ["product", "A product page"],
  ["account", "My account"],
  ["seller", "Seller portal"],
  ["other", "Something else"],
] as const;

const SEVERITIES = [
  ["low", "Minor", "Annoying, but I can carry on"],
  ["medium", "Normal", "Gets in the way"],
  ["high", "Serious", "I cannot finish what I came to do"],
  ["critical", "Critical", "Money or data looks wrong"],
] as const;

export function BugReporter({ trigger }: { trigger?: React.ReactNode } = {}) {
  const [open, setOpen] = useState(false);
  const [sent, setSent] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showContext, setShowContext] = useState(false);
  const [form, setForm] = useState({
    title: "",
    description: "",
    steps: "",
    expected: "",
    actual: "",
    area: "other",
    severity: "medium",
  });

  // Errors are only useful if capture starts before the failure, so this begins
  // at mount rather than when the form opens.
  useEffect(() => installConsoleCapture(), []);

  const context = open ? pageContext() : null;
  const errors = open ? recentErrors() : [];

  async function submit() {
    setSending(true);
    setError(null);
    try {
      const token = getToken();
      const res = await fetch(`${API}/api/bugs`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          // Sent when signed in so the reporter can track it, but never
          // required — a bug hit on the way to signing in is worth having.
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ ...form, ...pageContext(), consoleLog: recentErrors() }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        throw new Error(
          Array.isArray(body?.message) ? body.message.join(" ") : (body?.message ?? "Could not send"),
        );
      }
      setSent(true);
      setForm({ title: "", description: "", steps: "", expected: "", actual: "", area: "other", severity: "medium" });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not send the report");
    } finally {
      setSending(false);
    }
  }

  const ready = form.title.trim().length >= 4 && form.description.trim().length >= 10;

  if (!open) {
    if (trigger) {
      return (
        // biome-ignore lint/a11y/useKeyWithClickEvents: forwards to the caller's control
        <span
          onClick={() => {
            setOpen(true);
            setSent(false);
          }}
          className="contents"
        >
          {trigger}
        </span>
      );
    }
    return (
      <button
        type="button"
        onClick={() => {
          setOpen(true);
          setSent(false);
        }}
        aria-label="Report a bug"
        title="Report a bug"
        // Rendered wherever it is placed rather than pinned to the viewport.
        //
        // It used to float over every page at bottom-left, permanently, on top of
        // an AI assistant button and a mobile action bar. Three floating controls
        // competing for the same corner is how a phone screen runs out of room —
        // and a bug report is not something people need one tap away at all
        // times. It now lives in the footer's help column and in the account
        // area, next to where its status is tracked.
        className="inline-flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
      >
        <Bug className="size-4" /> Report a bug
      </button>
    );
  }

  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-black/40 p-0 backdrop-blur-sm sm:items-center sm:p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="bug-title"
        className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-3xl border border-border bg-card p-5 sm:rounded-3xl"
      >
        <div className="flex items-start justify-between gap-3">
          <h2 id="bug-title" className="inline-flex items-center gap-2 font-display text-lg font-bold">
            <Bug className="size-5 text-primary" /> Report a bug
          </h2>
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Close"
            className="rounded-lg p-1 text-muted-foreground hover:bg-secondary hover:text-foreground"
          >
            <X className="size-4" />
          </button>
        </div>

        {sent ? (
          <div className="py-8 text-center">
            <Check className="mx-auto mb-3 size-10 text-emerald-500" />
            <p className="font-semibold">Thanks — that's logged.</p>
            <p className="mt-1 text-sm text-muted-foreground">
              We captured the page and the errors it threw, so we should be able to reproduce it.
              {getToken() ? " You can follow it in your account." : ""}
            </p>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="mt-5 rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground"
            >
              Done
            </button>
          </div>
        ) : (
          <div className="mt-4 space-y-3">
            <label className="block text-sm">
              <span className="mb-1 block font-medium">What went wrong?</span>
              <input
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="Cart total is wrong after applying a coupon"
                className="w-full rounded-xl border border-border bg-background px-3 py-2.5"
              />
            </label>

            <label className="block text-sm">
              <span className="mb-1 block font-medium">Tell us more</span>
              <textarea
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                rows={3}
                placeholder="What you were doing when it happened."
                className="w-full rounded-xl border border-border bg-background px-3 py-2.5"
              />
            </label>

            {/* Expected/actual asked separately: "it does not work" is the most
                common report and the least actionable one. */}
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-sm">
                <span className="mb-1 block font-medium">What did you expect?</span>
                <input
                  value={form.expected}
                  onChange={(e) => setForm({ ...form, expected: e.target.value })}
                  placeholder="₹450 after the discount"
                  className="w-full rounded-xl border border-border bg-background px-3 py-2.5"
                />
              </label>
              <label className="block text-sm">
                <span className="mb-1 block font-medium">What happened instead?</span>
                <input
                  value={form.actual}
                  onChange={(e) => setForm({ ...form, actual: e.target.value })}
                  placeholder="Still showed ₹500"
                  className="w-full rounded-xl border border-border bg-background px-3 py-2.5"
                />
              </label>
            </div>

            <label className="block text-sm">
              <span className="mb-1 block font-medium">Steps to reproduce (optional)</span>
              <textarea
                value={form.steps}
                onChange={(e) => setForm({ ...form, steps: e.target.value })}
                rows={2}
                placeholder="1. Add any item  2. Apply WELCOME10  3. Look at the total"
                className="w-full rounded-xl border border-border bg-background px-3 py-2.5"
              />
            </label>

            <div className="grid gap-3 sm:grid-cols-2">
              {/* The shared Select, not a native <select>. A native one renders
                  the OS control — its own chevron, its own option list in the OS
                  colours — which inside a dark themed dialog reads as a broken
                  widget rather than a styled one. */}
              <div className="text-sm">
                <span className="mb-1 block font-medium">Where?</span>
                <Select
                  ariaLabel="Which part of the site"
                  value={form.area}
                  onChange={(area) => setForm({ ...form, area })}
                  options={AREAS.map(([value, label]) => ({ value, label }))}
                />
              </div>
              <div className="text-sm">
                <span className="mb-1 block font-medium">How bad?</span>
                <Select
                  ariaLabel="Severity"
                  value={form.severity}
                  onChange={(severity) => setForm({ ...form, severity })}
                  options={SEVERITIES.map(([value, label, hint]) => ({
                    value,
                    label: `${label} — ${hint}`,
                  }))}
                />
              </div>
            </div>

            {/* Shown, not hidden: people are entitled to see what a bug report
                sends about them before they send it. */}
            <div className="rounded-xl border border-border bg-secondary/30 p-3">
              <button
                type="button"
                onClick={() => setShowContext((v) => !v)}
                aria-expanded={showContext}
                className="flex w-full items-center gap-2 text-left text-sm font-medium"
              >
                <span className="flex-1">
                  We'll also attach this page's details
                  {errors.length > 0 ? ` and ${errors.length} recent error${errors.length === 1 ? "" : "s"}` : ""}
                </span>
                <ChevronDown className={`size-4 transition-transform ${showContext ? "rotate-180" : ""}`} />
              </button>
              {showContext && context && (
                <dl className="mt-2 space-y-1 text-xs text-muted-foreground">
                  <div className="truncate">Page: {context.url}</div>
                  <div>Screen: {context.viewport}</div>
                  <div className="truncate">Browser: {context.userAgent}</div>
                  <div>Version: {context.appVersion}</div>
                  {errors.slice(-3).map((e) => (
                    <div key={`${e.at}-${e.message}`} className="truncate text-destructive">
                      {e.kind}: {e.message}
                    </div>
                  ))}
                </dl>
              )}
            </div>

            {error && (
              <p className="flex items-start gap-2 rounded-xl border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                <AlertTriangle className="mt-0.5 size-4 shrink-0" /> {error}
              </p>
            )}

            <button
              type="button"
              disabled={!ready || sending}
              onClick={submit}
              className="w-full rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground disabled:opacity-50"
            >
              {sending ? (
                <span className="inline-flex items-center gap-2">
                  <Loader2 className="size-4 animate-spin" /> Sending…
                </span>
              ) : (
                "Send report"
              )}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
