"use client";

import { Bug, Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import { BugReporter } from "@/components/site/bug-reporter";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth";

/**
 * Bug reports the customer has filed, and what happened to them.
 *
 * Reporting used to be a one-way action: the report went into an admin queue and
 * the person who took the trouble to write it never heard anything again. That
 * teaches people not to bother a second time, which costs far more than the
 * feature saves.
 */

type MyBug = {
  id: string;
  title: string;
  description: string;
  severity: string;
  area: string;
  status: string;
  url: string | null;
  resolution: string | null;
  createdAt: string;
  updatedAt: string;
};

const STATUS_COPY: Record<string, { label: string; tone: "accent" | "success" | "destructive" | "default" }> = {
  new: { label: "Received", tone: "default" },
  triaged: { label: "Triaged", tone: "accent" },
  in_progress: { label: "Being fixed", tone: "accent" },
  resolved: { label: "Fixed", tone: "success" },
  wont_fix: { label: "Not planned", tone: "destructive" },
  duplicate: { label: "Already known", tone: "default" },
};

export default function BugReportsPage() {
  const { isAuthed, ready } = useAuth();
  const [rows, setRows] = useState<MyBug[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!ready) return;
    if (!isAuthed) {
      setRows([]);
      return;
    }
    apiFetch<MyBug[]>("/api/bugs/mine")
      .then(setRows)
      .catch((e) => setError(e instanceof Error ? e.message : "Could not load your reports"));
  }, [ready, isAuthed]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="inline-flex items-center gap-2 font-display text-3xl font-bold">
            <Bug className="size-7 text-primary" /> Bug reports
          </h1>
          <p className="mt-1 text-muted-foreground">
            Problems you have reported, and where each one got to.
          </p>
        </div>
        <BugReporter
          trigger={
            <Button variant="secondary">
              <Bug className="size-4" /> Report a bug
            </Button>
          }
        />
      </div>

      {error && <p className="text-sm text-destructive">{error}</p>}

      {!ready || (isAuthed && rows === null) ? (
        <div className="flex items-center gap-2 rounded-2xl border border-border bg-card/40 p-5 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" /> Loading…
        </div>
      ) : !isAuthed ? (
        <div className="rounded-2xl border border-dashed border-border bg-card/30 p-8 text-center text-muted-foreground">
          Sign in to see the reports you have filed.
        </div>
      ) : rows?.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-card/30 p-8 text-center">
          <p className="font-medium">Nothing reported yet</p>
          <p className="mt-1 text-sm text-muted-foreground">
            If something on the site misbehaves, tell us — it comes straight to the engineers, with
            the page and browser details attached automatically.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {rows?.map((bug) => {
            const status = STATUS_COPY[bug.status] ?? { label: bug.status, tone: "default" as const };
            return (
              <div key={bug.id} className="rounded-2xl border border-border bg-card/40 p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <p className="min-w-0 flex-1 font-medium">{bug.title}</p>
                  <Badge variant={status.tone}>{status.label}</Badge>
                </div>
                <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{bug.description}</p>
                <p className="mt-2 text-xs text-muted-foreground">
                  {bug.area} · {bug.severity} · reported{" "}
                  {new Date(bug.createdAt).toLocaleDateString("en-IN", {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  })}
                </p>
                {/* The reply, when there is one. This is the whole point of the
                    page: a report that was looked at and closed with a reason is
                    a different experience from one that vanished. */}
                {bug.resolution && (
                  <p className="mt-2 rounded-xl border border-border bg-secondary/30 px-3 py-2 text-sm">
                    <span className="font-medium">Update: </span>
                    {bug.resolution}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
