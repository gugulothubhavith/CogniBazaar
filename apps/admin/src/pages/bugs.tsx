import { PageHeader, QueryState } from "@/components/page";
import { Badge, Button, Card, Select } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { ApiError, api } from "@/lib/api";
import type { BugReportRow } from "@/lib/types";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bug, ChevronDown, ChevronRight, Monitor } from "lucide-react";
import { useState } from "react";

/**
 * Bug triage queue.
 *
 * The API has had these endpoints since the reporter shipped, but nothing in the
 * admin ever called them — reports went into the database and no operator
 * surface existed to read them. People were filing bugs into a void.
 *
 * Every report arrives with the page, viewport, browser and recent console
 * errors already attached, so triage starts from evidence rather than from
 * "which page were you on?".
 */

const STATUSES = [
  { value: "", label: "All statuses" },
  { value: "new", label: "New" },
  { value: "triaged", label: "Triaged" },
  { value: "in_progress", label: "In progress" },
  { value: "resolved", label: "Resolved" },
  { value: "wont_fix", label: "Won't fix" },
  { value: "duplicate", label: "Duplicate" },
];

const SEVERITIES = [
  { value: "", label: "Any severity" },
  { value: "critical", label: "Critical" },
  { value: "high", label: "High" },
  { value: "medium", label: "Medium" },
  { value: "low", label: "Low" },
];

const SEVERITY_TONE: Record<string, "destructive" | "warning" | "accent" | "muted"> = {
  critical: "destructive",
  high: "warning",
  medium: "accent",
  low: "muted",
};

export function BugsPage() {
  const qc = useQueryClient();
  const toast = useToast();
  const [status, setStatus] = useState("");
  const [severity, setSeverity] = useState("");

  const bugsQ = useQuery({
    queryKey: ["bug-reports", status, severity],
    queryFn: () => api.bugs(status || undefined, severity || undefined),
  });
  const statsQ = useQuery({ queryKey: ["bug-report-stats"], queryFn: api.bugStats });

  const update = useMutation({
    mutationFn: ({ id, body }: { id: string; body: Parameters<typeof api.updateBug>[1] }) =>
      api.updateBug(id, body),
    onSuccess: () => {
      toast.success("Report updated.");
      qc.invalidateQueries({ queryKey: ["bug-reports"] });
      qc.invalidateQueries({ queryKey: ["bug-report-stats"] });
    },
    onError: (e: unknown) =>
      toast.error(e instanceof ApiError ? e.message : "Could not update the report"),
  });

  const stats = statsQ.data;

  return (
    <div>
      <PageHeader
        title="Bug reports"
        description="Problems reported from the storefront, with the page and browser context attached."
        actions={
          <div className="flex gap-2">
            <Select value={severity} onChange={(e) => setSeverity(e.target.value)} className="w-40">
              {SEVERITIES.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </Select>
            <Select value={status} onChange={(e) => setStatus(e.target.value)} className="w-44">
              {STATUSES.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </Select>
          </div>
        }
      />

      {stats && (
        <div className="mb-5 grid gap-3 sm:grid-cols-3">
          <Stat label="Open" value={stats.open} />
          <Stat label="Critical open" value={stats.critical} tone="destructive" />
          <Stat label="Reported all time" value={stats.total} />
        </div>
      )}

      <QueryState isLoading={bugsQ.isLoading} error={bugsQ.error}>
        {(bugsQ.data ?? []).length === 0 ? (
          <Card className="p-8 text-center text-sm text-muted-foreground">
            <Bug className="mx-auto mb-2 size-6" />
            No reports{status || severity ? " matching those filters" : " yet"}.
          </Card>
        ) : (
          <div className="space-y-3">
            {(bugsQ.data ?? []).map((bug) => (
              <BugRow
                key={bug.id}
                bug={bug}
                busy={update.isPending}
                onUpdate={(body) => update.mutate({ id: bug.id, body })}
              />
            ))}
          </div>
        )}
      </QueryState>
    </div>
  );
}

function Stat({
  label,
  value,
  tone,
}: {
  label: string;
  value: number;
  tone?: "destructive";
}) {
  return (
    <Card className="p-4">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p
        className={
          tone === "destructive" && value > 0
            ? "mt-1 text-2xl font-bold text-destructive"
            : "mt-1 text-2xl font-bold"
        }
      >
        {value}
      </p>
    </Card>
  );
}

function BugRow({
  bug,
  busy,
  onUpdate,
}: {
  bug: BugReportRow;
  busy: boolean;
  onUpdate: (body: Parameters<typeof api.updateBug>[1]) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const [resolution, setResolution] = useState(bug.resolution ?? "");

  return (
    <Card className="p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="flex min-w-0 flex-1 items-start gap-2 text-left"
        >
          {expanded ? (
            <ChevronDown className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
          ) : (
            <ChevronRight className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
          )}
          <span className="min-w-0">
            <span className="flex flex-wrap items-center gap-2">
              <Badge tone={SEVERITY_TONE[bug.severity] ?? "muted"}>{bug.severity}</Badge>
              <Badge tone="muted">{bug.area}</Badge>
              <span className="font-medium">{bug.title}</span>
            </span>
            <span className="mt-1 block text-xs text-muted-foreground">
              {bug.reporter ? `${bug.reporter.name} · ` : "Anonymous · "}
              {new Date(bug.createdAt).toLocaleString()}
              {bug.url ? ` · ${bug.url}` : ""}
            </span>
          </span>
        </button>

        <Select
          value={bug.status}
          onChange={(e) => onUpdate({ status: e.target.value })}
          disabled={busy}
          className="w-40"
        >
          {STATUSES.filter((s) => s.value).map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </Select>
      </div>

      {expanded && (
        <div className="mt-4 space-y-3 border-t border-border pt-3 text-sm">
          <Field label="What happened">{bug.description}</Field>
          {bug.steps && <Field label="Steps">{bug.steps}</Field>}
          {bug.expected && <Field label="Expected">{bug.expected}</Field>}
          {bug.actual && <Field label="Actual">{bug.actual}</Field>}

          {/* Auto-captured context. This is the difference between a report you
              can act on and one that needs a round-trip to the reporter. */}
          <div className="rounded-xl border border-border bg-secondary/30 p-3">
            <p className="mb-1.5 flex items-center gap-1.5 text-xs font-medium">
              <Monitor className="size-3.5" /> Captured automatically
            </p>
            <dl className="grid gap-x-4 gap-y-1 text-xs sm:grid-cols-2">
              <Meta label="Page" value={bug.url} />
              <Meta label="Viewport" value={bug.viewport} />
              <Meta label="Build" value={bug.appVersion} />
              <Meta label="Browser" value={bug.userAgent} />
            </dl>
            {bug.consoleLog.length > 0 && (
              <details className="mt-2">
                <summary className="cursor-pointer text-xs text-muted-foreground">
                  {bug.consoleLog.length} console error(s) captured on that page
                </summary>
                <pre className="mt-1.5 max-h-40 overflow-auto whitespace-pre-wrap rounded-lg bg-background p-2 text-[11px]">
                  {JSON.stringify(bug.consoleLog, null, 2)}
                </pre>
              </details>
            )}
          </div>

          <div>
            <label htmlFor={`res-${bug.id}`} className="mb-1 block text-xs font-medium">
              Resolution — shown to the reporter on their account page
            </label>
            <div className="flex gap-2">
              <input
                id={`res-${bug.id}`}
                value={resolution}
                onChange={(e) => setResolution(e.target.value)}
                placeholder="What you found, or why it will not be fixed"
                className="flex-1 rounded-lg border border-border bg-background px-3 py-2 text-sm"
              />
              <Button
                size="sm"
                disabled={busy || resolution === (bug.resolution ?? "")}
                onClick={() => onUpdate({ resolution })}
              >
                Save
              </Button>
            </div>
          </div>
        </div>
      )}
    </Card>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <p className="mt-0.5 whitespace-pre-wrap">{children}</p>
    </div>
  );
}

function Meta({ label, value }: { label: string; value: string | null }) {
  if (!value) return null;
  return (
    <div className="flex gap-1.5">
      <dt className="shrink-0 text-muted-foreground">{label}:</dt>
      <dd className="min-w-0 truncate font-mono">{value}</dd>
    </div>
  );
}

export default BugsPage;
