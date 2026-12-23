import { TableBrowser } from "@/components/database/table-browser";
import { PageHeader, QueryState } from "@/components/page";
import { ConfirmBar, Modal } from "@/components/ui/modal";
import { Badge, Button, Card, Field, Input, StatePanel } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { ApiError, api } from "@/lib/api";
import type { DbBackup } from "@/lib/types";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Activity, Database, HardDriveDownload, Plus, RotateCcw, Table2 } from "lucide-react";
import { type FormEvent, type ReactNode, useState } from "react";

function formatBytes(kb: number): string {
  if (kb < 1024) return `${kb.toLocaleString()} KB`;
  return `${(kb / 1024).toLocaleString(undefined, { maximumFractionDigits: 1 })} MB`;
}

export function DatabasePage() {
  const qc = useQueryClient();
  const toast = useToast();

  const overviewQ = useQuery({ queryKey: ["db-overview"], queryFn: () => api.dbOverview() });
  const healthQ = useQuery({
    queryKey: ["db-health"],
    queryFn: () => api.dbHealth(),
    refetchInterval: 30000,
  });
  const metricsQ = useQuery({
    queryKey: ["db-metrics"],
    queryFn: () => api.dbMetrics(),
    refetchInterval: 30000,
  });
  const backupsQ = useQuery({ queryKey: ["db-backups"], queryFn: () => api.dbBackups() });

  const [creating, setCreating] = useState(false);
  const [label, setLabel] = useState("");
  const [restoring, setRestoring] = useState<DbBackup | null>(null);
  const [tab, setTab] = useState<"browse" | "monitor">("browse");

  const onError = (e: unknown) =>
    toast.error(e instanceof ApiError ? e.message : "Something went wrong. Are you signed in as admin?");

  const createMut = useMutation({
    mutationFn: (l: string) => api.dbCreateBackup(l || undefined),
    onSuccess: () => {
      toast.success("Backup created.");
      setCreating(false);
      setLabel("");
      qc.invalidateQueries({ queryKey: ["db-backups"] });
      qc.invalidateQueries({ queryKey: ["db-overview"] });
    },
    onError,
  });
  const restoreMut = useMutation({
    mutationFn: (b: DbBackup) => api.dbRestore(b.id),
    onSuccess: (res) => {
      toast.success(res.note || "Backup restored.");
      setRestoring(null);
      qc.invalidateQueries({ queryKey: ["db-overview"] });
      qc.invalidateQueries({ queryKey: ["db-backups"] });
    },
    onError,
  });

  const createBackup = () => createMut.mutate(label);
  const submitCreate = (e: FormEvent) => {
    e.preventDefault();
    createBackup();
  };

  const health = healthQ.data;
  const metrics = metricsQ.data;
  const overview = overviewQ.data;
  const tables = [...(overview?.tables ?? [])].sort((a, b) => b.rows - a.rows);

  return (
    <div>
      <PageHeader
        title="Database Center"
        description="Browse every table with column-aware filters, plus datastore health, live metrics and backups. Credentials are never readable here."
        actions={
          <Button variant="aurora" onClick={() => setCreating(true)}>
            <Plus /> Create backup
          </Button>
        }
      />

      <div className="mb-5 flex gap-1 rounded-xl bg-secondary/50 p-1">
        {(
          [
            ["browse", "Browse tables", Table2],
            ["monitor", "Health & backups", Activity],
          ] as const
        ).map(([key, label, Icon]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`flex flex-1 items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
              tab === key ? "bg-background shadow-sm" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Icon className="size-4" />
            {label}
          </button>
        ))}
      </div>

      {tab === "browse" ? (
        <TableBrowser />
      ) : (
      <>

      {/* ── Health banner ── */}
      {health && (
        <Card className="mb-5 p-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="grid size-11 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-emerald-500/30 to-teal-500/30">
              <Activity className="size-5" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <p className="font-display font-bold">Health</p>
                <Badge tone={health.status === "healthy" ? "success" : "destructive"}>{health.status}</Badge>
              </div>
              <p className="text-sm text-muted-foreground">
                {health.connection} · {health.latencyMs} ms latency
              </p>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {health.checks.map((c) => (
              <Badge key={c.name} tone={c.ok ? "success" : "destructive"}>
                <span className={`size-1.5 rounded-full ${c.ok ? "bg-success" : "bg-destructive"}`} />
                {c.name}
                {c.detail ? ` · ${c.detail}` : ""}
              </Badge>
            ))}
          </div>
        </Card>
      )}

      {/* ── Metrics row ── */}
      {metrics && (
        <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-5">
          <Stat label="Queries / min" value={metrics.queriesPerMin.toLocaleString()} />
          <Stat label="Storage" value={formatBytes(metrics.storageUsedKb)} />
          <Stat label="Replication lag" value={`${metrics.replicationLagMs} ms`} />
          <Stat label="Connections" value={metrics.connections.toLocaleString()} />
          <Stat label="Cache hit rate" value={`${metrics.cacheHitRate}%`} />
        </div>
      )}

      {/* ── Overview ── */}
      <QueryState isLoading={overviewQ.isLoading} error={overviewQ.error}>
        {overview && (
          <Card className="mb-5 p-4">
            <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
              <Stat label="Provider" value={overview.provider} />
              <Stat label="Database file" value={overview.databaseFile} mono />
              <Stat label="Tables" value={overview.totalTables.toLocaleString()} />
              <Stat label="Total rows" value={overview.totalRows.toLocaleString()} />
            </div>
            <h3 className="mb-2.5 font-display text-sm font-bold text-muted-foreground">Tables</h3>
            <div className="grid grid-cols-2 gap-2 lg:grid-cols-3">
              {tables.map((t) => (
                <div
                  key={t.name}
                  className="flex items-center justify-between gap-2 rounded-xl border border-border bg-background/40 px-3 py-2"
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <Table2 className="size-4 shrink-0 text-muted-foreground" />
                    <span className="truncate font-mono text-sm">{t.name}</span>
                  </span>
                  <Badge tone="muted">{t.rows.toLocaleString()}</Badge>
                </div>
              ))}
            </div>
          </Card>
        )}
      </QueryState>

      {/* ── Backups ── */}
      <Card className="p-4">
        <h3 className="mb-3 font-display text-sm font-bold">Backups</h3>
        <QueryState isLoading={backupsQ.isLoading} error={backupsQ.error}>
          {(backupsQ.data ?? []).length === 0 ? (
            <StatePanel title="No backups yet" icon={<Database />}>
              Create your first snapshot of the database.
            </StatePanel>
          ) : (
            <div className="space-y-2.5">
              {(backupsQ.data ?? []).map((b) => (
                <div
                  key={b.id}
                  className="flex items-center gap-4 rounded-xl border border-border bg-background/40 p-3"
                >
                  <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-sky-500/30 to-indigo-500/30">
                    <HardDriveDownload className="size-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p className="truncate font-semibold">{b.label}</p>
                      <Badge tone={b.status === "ready" || b.status === "done" ? "success" : "muted"}>
                        {b.status}
                      </Badge>
                    </div>
                    <p className="truncate text-sm text-muted-foreground">
                      {new Date(b.createdAt).toLocaleString()} · {b.rows.toLocaleString()} rows · {b.tables} tables ·{" "}
                      {formatBytes(b.sizeKb)}
                    </p>
                  </div>
                  <Button variant="outline" size="sm" onClick={() => setRestoring(b)}>
                    <RotateCcw /> Restore
                  </Button>
                </div>
              ))}
            </div>
          )}
        </QueryState>
      </Card>

      {/* ── Create backup modal ── */}
      <Modal
        open={creating}
        onClose={() => setCreating(false)}
        title="Create backup"
        description="Snapshot the current database."
      >
        <form onSubmit={submitCreate} className="space-y-4">
          <Field label="Label" hint="Optional — defaults to a timestamped name">
            <Input
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="Before migration"
              autoFocus
            />
          </Field>
          <ConfirmBar
            onCancel={() => setCreating(false)}
            onConfirm={createBackup}
            confirmLabel="Create backup"
            loading={createMut.isPending}
          />
          <button type="submit" className="hidden" aria-hidden="true" tabIndex={-1} />
        </form>
      </Modal>

      {/* ── Restore modal ── */}
      <Modal
        open={!!restoring}
        onClose={() => setRestoring(null)}
        title="Restore backup?"
        description={restoring?.label}
      >
        <p className="text-sm text-muted-foreground">
          This will restore the database to the state captured by this backup. Current data may be overwritten.
        </p>
        <ConfirmBar
          destructive
          confirmLabel="Restore backup"
          loading={restoreMut.isPending}
          onCancel={() => setRestoring(null)}
          onConfirm={() => restoring && restoreMut.mutate(restoring)}
        />
      </Modal>
      </>
      )}
    </div>
  );
}

function Stat({ label, value, mono }: { label: string; value: ReactNode; mono?: boolean }) {
  return (
    <div className="rounded-xl border border-border bg-background/40 px-3 py-2.5">
      <p className="text-xs font-semibold text-muted-foreground">{label}</p>
      <p className={`mt-0.5 truncate font-display text-lg font-bold ${mono ? "font-mono text-sm" : ""}`}>{value}</p>
    </div>
  );
}
