import { PageHeader, QueryState } from "@/components/page";
import { ConfirmBar, Modal } from "@/components/ui/modal";
import { Badge, Button, Card, Field, Input, Select, StatePanel, Textarea } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { ApiError, api } from "@/lib/api";
import type { ScheduledJob, SchedulerCalendar } from "@/lib/types";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Ban,
  CalendarClock,
  CalendarDays,
  ListChecks,
  Pencil,
  Play,
  Plus,
  Trash2,
} from "lucide-react";
import { type FormEvent, useState } from "react";

type BadgeTone = "default" | "primary" | "accent" | "success" | "warning" | "destructive" | "muted";

const KINDS = [
  "campaign",
  "coupon",
  "discount",
  "sale",
  "notification",
  "email",
  "banner",
  "maintenance",
  "announcement",
  "product_launch",
] as const;
const ACTIONS = ["publish", "expire", "enable", "disable", "send"] as const;
const RECURRENCES = ["none", "daily", "weekly", "monthly"] as const;

const STATUS_TONE: Record<string, BadgeTone> = {
  scheduled: "accent",
  running: "primary",
  done: "success",
  failed: "destructive",
  cancelled: "muted",
};
const PHASE_TONE: Record<string, BadgeTone> = {
  overdue: "destructive",
  upcoming: "accent",
  done: "muted",
};

type View = "timeline" | "calendar" | "all";

type JobForm = Partial<ScheduledJob> & { payloadText?: string };

const empty = (): JobForm => ({
  name: "",
  kind: "campaign",
  action: "publish",
  recurrence: "none",
  runAt: new Date().toISOString(),
  refId: "",
  payloadText: "",
});

function toLocalInput(iso?: string): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  // Shift to local time then slice to "YYYY-MM-DDTHH:mm".
  const offset = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - offset).toISOString().slice(0, 16);
}

function jobToForm(j: ScheduledJob): JobForm {
  return {
    ...j,
    payloadText: j.payload ? JSON.stringify(j.payload, null, 2) : "",
  };
}

export function SchedulerPage() {
  const qc = useQueryClient();
  const toast = useToast();
  const [view, setView] = useState<View>("timeline");

  const calendarQ = useQuery({ queryKey: ["scheduler-calendar"], queryFn: () => api.schedulerCalendar() });
  const timelineQ = useQuery({ queryKey: ["scheduler-timeline"], queryFn: () => api.schedulerTimeline() });
  const allQ = useQuery({ queryKey: ["scheduler"], queryFn: () => api.scheduler() });

  const [editing, setEditing] = useState<JobForm | null>(null);
  const [deleting, setDeleting] = useState<ScheduledJob | null>(null);
  const [payloadError, setPayloadError] = useState<string | null>(null);

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["scheduler"] });
    qc.invalidateQueries({ queryKey: ["scheduler-timeline"] });
    qc.invalidateQueries({ queryKey: ["scheduler-calendar"] });
  };
  const onError = (e: unknown) =>
    toast.error(e instanceof ApiError ? e.message : "Something went wrong. Are you signed in as admin?");

  const saveMut = useMutation({
    mutationFn: (body: Partial<ScheduledJob> & { id?: string }) =>
      body.id ? api.updateJob(body.id, body) : api.createJob(body),
    onSuccess: (_d, body) => {
      toast.success(body.id ? "Job updated." : "Job scheduled.");
      setEditing(null);
      setPayloadError(null);
      invalidate();
    },
    onError,
  });
  const deleteMut = useMutation({
    mutationFn: (j: ScheduledJob) => api.deleteJob(j.id),
    onSuccess: () => {
      toast.success("Job removed.");
      setDeleting(null);
      invalidate();
    },
    onError,
  });
  const runMut = useMutation({
    mutationFn: (j: ScheduledJob) => api.runJob(j.id),
    onSuccess: () => {
      toast.success("Job run triggered.");
      invalidate();
    },
    onError,
  });
  const cancelMut = useMutation({
    mutationFn: (j: ScheduledJob) => api.cancelJob(j.id),
    onSuccess: () => {
      toast.success("Job cancelled.");
      invalidate();
    },
    onError,
  });

  const save = () => {
    if (!editing) return;
    let payload: Record<string, unknown> | undefined;
    const text = (editing.payloadText ?? "").trim();
    if (text) {
      try {
        const parsed = JSON.parse(text);
        if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
          setPayloadError("Payload must be a JSON object.");
          return;
        }
        payload = parsed as Record<string, unknown>;
      } catch {
        setPayloadError("Invalid JSON.");
        return;
      }
    }
    setPayloadError(null);
    const { payloadText: _omit, ...rest } = editing;
    saveMut.mutate({ ...rest, payload });
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    save();
  };

  // Status counts — prefer the calendar's counts, otherwise compute from the flat list.
  const counts: Record<string, number> =
    calendarQ.data?.counts ??
    (allQ.data ?? []).reduce<Record<string, number>>((acc, j) => {
      acc[j.status] = (acc[j.status] ?? 0) + 1;
      return acc;
    }, {});

  return (
    <div>
      <PageHeader
        title="Scheduler"
        description="Time-based automation — publish campaigns, expire sales, send notifications and run maintenance on a schedule."
        actions={
          <Button variant="aurora" onClick={() => setEditing(empty())}>
            <Plus /> Schedule job
          </Button>
        }
      />

      <div className="mb-5 flex flex-wrap items-center gap-2">
        {Object.entries(counts).map(([status, n]) => (
          <Badge key={status} tone={STATUS_TONE[status] ?? "default"}>
            {status} · {n}
          </Badge>
        ))}
      </div>

      <div className="mb-5 inline-flex rounded-xl border border-border bg-card/40 p-1">
        {(
          [
            { key: "timeline", label: "Timeline", icon: <CalendarClock /> },
            { key: "calendar", label: "Calendar", icon: <CalendarDays /> },
            { key: "all", label: "All jobs", icon: <ListChecks /> },
          ] as const
        ).map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setView(t.key)}
            className={`inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm font-semibold transition-colors [&_svg]:size-4 ${
              view === t.key ? "bg-aurora text-white shadow-glow" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {t.icon}
            {t.label}
          </button>
        ))}
      </div>

      {view === "timeline" && (
        <TimelineView
          query={timelineQ}
          onEdit={(j) => setEditing(jobToForm(j))}
          onDelete={setDeleting}
          onRun={(j) => runMut.mutate(j)}
          onCancel={(j) => cancelMut.mutate(j)}
        />
      )}
      {view === "calendar" && (
        <CalendarView
          query={calendarQ}
          onEdit={(j) => setEditing(jobToForm(j))}
          onDelete={setDeleting}
          onRun={(j) => runMut.mutate(j)}
          onCancel={(j) => cancelMut.mutate(j)}
        />
      )}
      {view === "all" && (
        <AllJobsView
          query={allQ}
          onEdit={(j) => setEditing(jobToForm(j))}
          onDelete={setDeleting}
          onRun={(j) => runMut.mutate(j)}
          onCancel={(j) => cancelMut.mutate(j)}
        />
      )}

      <Modal
        open={!!editing}
        onClose={() => {
          setEditing(null);
          setPayloadError(null);
        }}
        title={editing?.id ? "Edit job" : "Schedule job"}
        description="Automation that fires at a chosen time."
      >
        {editing && (
          <form onSubmit={submit} className="space-y-4">
            <Field label="Name">
              <Input
                value={editing.name ?? ""}
                onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                placeholder="Publish Diwali campaign"
                required
              />
            </Field>

            <div className="grid grid-cols-2 gap-3">
              <Field label="Kind">
                <Select
                  value={editing.kind ?? "campaign"}
                  onChange={(e) => setEditing({ ...editing, kind: e.target.value })}
                >
                  {KINDS.map((k) => (
                    <option key={k} value={k}>
                      {k.replace(/_/g, " ")}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Action">
                <Select
                  value={editing.action ?? "publish"}
                  onChange={(e) => setEditing({ ...editing, action: e.target.value })}
                >
                  {ACTIONS.map((a) => (
                    <option key={a} value={a}>
                      {a}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Field label="Run at">
                <Input
                  type="datetime-local"
                  value={toLocalInput(editing.runAt)}
                  onChange={(e) =>
                    setEditing({
                      ...editing,
                      runAt: e.target.value ? new Date(e.target.value).toISOString() : "",
                    })
                  }
                  required
                />
              </Field>
              <Field label="Recurrence">
                <Select
                  value={editing.recurrence ?? "none"}
                  onChange={(e) => setEditing({ ...editing, recurrence: e.target.value })}
                >
                  {RECURRENCES.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>

            <Field label="Reference ID" hint="id of the entity to act on">
              <Input
                value={editing.refId ?? ""}
                onChange={(e) => setEditing({ ...editing, refId: e.target.value })}
                placeholder="optional"
              />
            </Field>

            <Field label="Payload (JSON)" hint="Optional JSON object passed to the job">
              <Textarea
                value={editing.payloadText ?? ""}
                onChange={(e) => setEditing({ ...editing, payloadText: e.target.value })}
                placeholder='{ "channel": "push" }'
                className="font-mono text-xs"
              />
            </Field>
            {payloadError && <p className="text-xs font-semibold text-destructive">{payloadError}</p>}

            <ConfirmBar
              onCancel={() => {
                setEditing(null);
                setPayloadError(null);
              }}
              onConfirm={save}
              confirmLabel={editing.id ? "Save changes" : "Schedule job"}
              loading={saveMut.isPending}
            />
            <button type="submit" className="hidden" aria-hidden="true" tabIndex={-1} />
          </form>
        )}
      </Modal>

      <Modal open={!!deleting} onClose={() => setDeleting(null)} title="Delete job?" description={deleting?.name}>
        <p className="text-sm text-muted-foreground">This scheduled job will be removed. This can't be undone.</p>
        <ConfirmBar
          destructive
          confirmLabel="Delete job"
          loading={deleteMut.isPending}
          onCancel={() => setDeleting(null)}
          onConfirm={() => deleting && deleteMut.mutate(deleting)}
        />
      </Modal>
    </div>
  );
}

type RowActions = {
  onEdit: (j: ScheduledJob) => void;
  onDelete: (j: ScheduledJob) => void;
  onRun: (j: ScheduledJob) => void;
  onCancel: (j: ScheduledJob) => void;
};

function JobCard({ job, onEdit, onDelete, onRun, onCancel }: { job: ScheduledJob } & RowActions) {
  return (
    <Card className="flex items-center gap-4 p-4">
      <div className="grid size-12 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-violet-500/30 to-fuchsia-500/30">
        <CalendarClock className="size-5" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="font-semibold">{job.name}</p>
          <Badge tone="primary">{job.kind.replace(/_/g, " ")}</Badge>
          <Badge tone="accent">{job.action}</Badge>
          <Badge tone={STATUS_TONE[job.status] ?? "default"}>{job.status}</Badge>
          {job.recurrence && job.recurrence !== "none" && <Badge tone="muted">{job.recurrence}</Badge>}
          {job.phase && <Badge tone={PHASE_TONE[job.phase] ?? "default"}>{job.phase}</Badge>}
        </div>
        <p className="truncate text-sm text-muted-foreground">
          {new Date(job.runAt).toLocaleString()}
          {job.lastRunAt ? ` · last run ${new Date(job.lastRunAt).toLocaleString()}` : ""}
          {job.refId ? ` · ref ${job.refId}` : ""}
        </p>
      </div>
      <div className="flex items-center gap-1">
        <Button variant="ghost" size="sm" onClick={() => onRun(job)}>
          <Play /> Run now
        </Button>
        <Button variant="ghost" size="sm" onClick={() => onCancel(job)}>
          <Ban /> Cancel
        </Button>
        <Button variant="ghost" size="icon" onClick={() => onEdit(job)} aria-label="Edit">
          <Pencil />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="text-destructive"
          onClick={() => onDelete(job)}
          aria-label="Delete"
        >
          <Trash2 />
        </Button>
      </div>
    </Card>
  );
}

type Q<T> = { isLoading: boolean; error: unknown; data: T | undefined };

function TimelineView({ query, ...actions }: { query: Q<ScheduledJob[]> } & RowActions) {
  const jobs = [...(query.data ?? [])].sort(
    (a, b) => new Date(a.runAt).getTime() - new Date(b.runAt).getTime(),
  );
  return (
    <QueryState isLoading={query.isLoading} error={query.error}>
      {jobs.length === 0 ? (
        <StatePanel title="Nothing scheduled" icon={<CalendarClock />}>
          Schedule your first job to automate the storefront.
        </StatePanel>
      ) : (
        <div className="space-y-2.5">
          {jobs.map((j) => (
            <JobCard key={j.id} job={j} {...actions} />
          ))}
        </div>
      )}
    </QueryState>
  );
}

function CalendarView({ query, ...actions }: { query: Q<SchedulerCalendar> } & RowActions) {
  const cal = query.data;
  return (
    <QueryState isLoading={query.isLoading} error={query.error}>
      {!cal || cal.days.length === 0 ? (
        <StatePanel title="Nothing on the calendar" icon={<CalendarClock />}>
          Schedule jobs to see them grouped by day.
        </StatePanel>
      ) : (
        <div className="grid gap-5 lg:grid-cols-[1fr_20rem]">
          <div className="space-y-6">
            {cal.days.map((day) => (
              <div key={day.date}>
                <h3 className="mb-2.5 font-display text-sm font-bold text-muted-foreground">
                  {new Date(day.date).toLocaleDateString(undefined, {
                    weekday: "long",
                    year: "numeric",
                    month: "long",
                    day: "numeric",
                  })}
                </h3>
                <div className="space-y-2.5">
                  {day.jobs.map((j) => (
                    <JobCard key={j.id} job={j} {...actions} />
                  ))}
                </div>
              </div>
            ))}
          </div>
          <Card className="h-fit p-4">
            <h3 className="mb-3 font-display text-sm font-bold">Upcoming (next 5)</h3>
            {cal.upcoming.length === 0 ? (
              <p className="text-sm text-muted-foreground">Nothing upcoming.</p>
            ) : (
              <ul className="space-y-3">
                {cal.upcoming.slice(0, 5).map((j) => (
                  <li key={j.id} className="border-b border-border pb-3 last:border-0 last:pb-0">
                    <div className="flex items-center gap-2">
                      <p className="min-w-0 flex-1 truncate text-sm font-semibold">{j.name}</p>
                      <Badge tone="primary">{j.kind.replace(/_/g, " ")}</Badge>
                    </div>
                    <p className="mt-0.5 text-xs text-muted-foreground">{new Date(j.runAt).toLocaleString()}</p>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      )}
    </QueryState>
  );
}

function AllJobsView({ query, ...actions }: { query: Q<ScheduledJob[]> } & RowActions) {
  const jobs = query.data ?? [];
  return (
    <QueryState isLoading={query.isLoading} error={query.error}>
      {jobs.length === 0 ? (
        <StatePanel title="No jobs" icon={<CalendarClock />}>
          Schedule your first job to automate the storefront.
        </StatePanel>
      ) : (
        <div className="space-y-2.5">
          {jobs.map((j) => (
            <JobCard key={j.id} job={j} {...actions} />
          ))}
        </div>
      )}
    </QueryState>
  );
}
