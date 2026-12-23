import { PageHeader, QueryState } from "@/components/page";
import { ConfirmBar, Modal } from "@/components/ui/modal";
import {
  Badge,
  Button,
  Card,
  Field,
  Input,
  Select,
  Switch,
  Textarea,
} from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { ApiError, api } from "@/lib/api";
import { formatDate } from "@/lib/cn";
import type { AppPlatform, AppRelease } from "@/lib/types";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Apple, type LucideIcon, Monitor, Pencil, Plus, Smartphone, Trash2 } from "lucide-react";
import { type FormEvent, useState } from "react";

const PLATFORMS: { id: AppPlatform; label: string; icon: LucideIcon }[] = [
  { id: "windows", label: "Windows", icon: Monitor },
  { id: "mac", label: "macOS", icon: Apple },
  { id: "android", label: "Android", icon: Smartphone },
  { id: "ios", label: "iOS", icon: Apple },
];

type ReleaseForm = Partial<AppRelease>;
const emptyRelease = (platform: AppPlatform): ReleaseForm => ({
  platform,
  version: "",
  channel: "stable",
  mandatory: false,
  notes: "",
  rolloutPct: 100,
});

export function ReleasesPage() {
  const qc = useQueryClient();
  const toast = useToast();
  const releasesQ = useQuery({ queryKey: ["releases"], queryFn: () => api.releases() });

  const [editing, setEditing] = useState<ReleaseForm | null>(null);
  const [deleting, setDeleting] = useState<AppRelease | null>(null);

  const invalidate = () => qc.invalidateQueries({ queryKey: ["releases"] });
  const onError = (e: unknown) =>
    toast.error(e instanceof ApiError ? e.message : "Action failed — check admin sign-in.");

  const saveMut = useMutation({
    mutationFn: (r: ReleaseForm) => (r.id ? api.updateRelease(r.id, r) : api.createRelease(r)),
    onSuccess: (_d, r) => {
      toast.success(r.id ? "Release updated." : "Release published.");
      setEditing(null);
      invalidate();
    },
    onError,
  });

  const deleteMut = useMutation({
    mutationFn: (r: AppRelease) => api.deleteRelease(r.id),
    onSuccess: () => {
      toast.success("Release removed.");
      setDeleting(null);
      invalidate();
    },
    onError,
  });

  const releases = releasesQ.data ?? [];
  function save() {
    if (editing) saveMut.mutate(editing);
  }
  function submit(e: FormEvent) {
    e.preventDefault();
    save();
  }

  return (
    <div>
      <PageHeader
        title="App releases"
        description="Device update management. Desktop & mobile clients poll these channels for the latest version, rollout % and force-update flag."
        actions={
          <Button variant="aurora" onClick={() => setEditing(emptyRelease("windows"))}>
            <Plus /> New release
          </Button>
        }
      />

      <QueryState isLoading={releasesQ.isLoading} error={releasesQ.error}>
        <div className="grid gap-4 lg:grid-cols-2">
          {PLATFORMS.map(({ id, label, icon: Icon }) => {
            const list = releases
              .filter((r) => r.platform === id)
              .sort((a, b) => b.version.localeCompare(a.version, undefined, { numeric: true }));
            const latest = list[0];
            return (
              <Card key={id} className="p-5">
                <div className="mb-4 flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <span className="grid size-9 place-items-center rounded-xl bg-secondary [&_svg]:size-4">
                      <Icon />
                    </span>
                    <div>
                      <h2 className="font-display font-bold">{label}</h2>
                      <p className="text-xs text-muted-foreground">
                        {latest
                          ? `Latest v${latest.version} · ${latest.channel}`
                          : "No releases yet"}
                      </p>
                    </div>
                  </div>
                  <Button variant="outline" size="sm" onClick={() => setEditing(emptyRelease(id))}>
                    <Plus /> Add
                  </Button>
                </div>

                {list.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-border py-6 text-center text-sm text-muted-foreground">
                    Publish the first {label} build.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {list.map((r) => (
                      <div
                        key={r.id}
                        className="flex items-center gap-3 rounded-xl border border-border bg-background/40 p-3"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono font-bold">v{r.version}</span>
                            <Badge tone={r.channel === "stable" ? "success" : "warning"}>
                              {r.channel}
                            </Badge>
                            {r.mandatory && <Badge tone="destructive">Force update</Badge>}
                            <Badge tone="muted">{r.rolloutPct}% rollout</Badge>
                          </div>
                          {r.notes && (
                            <p className="mt-1 line-clamp-1 text-xs text-muted-foreground">
                              {r.notes}
                            </p>
                          )}
                          <p className="mt-0.5 text-[11px] text-muted-foreground/70">
                            {formatDate(r.createdAt)}
                          </p>
                        </div>
                        <div className="flex gap-0.5">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            onClick={() => setEditing(r)}
                            aria-label="Edit"
                          >
                            <Pencil />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-destructive"
                            onClick={() => setDeleting(r)}
                            aria-label="Delete"
                          >
                            <Trash2 />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      </QueryState>

      <Modal
        open={!!editing}
        onClose={() => setEditing(null)}
        title={editing?.id ? "Edit release" : "Publish release"}
        description="Pushed to clients on their next update check."
      >
        {editing && (
          <form onSubmit={submit} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <Field label="Platform">
                <Select
                  value={editing.platform}
                  onChange={(e) => setEditing({ ...editing, platform: e.target.value })}
                >
                  {PLATFORMS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Version" hint="semver, e.g. 1.4.2">
                <Input
                  value={editing.version ?? ""}
                  onChange={(e) => setEditing({ ...editing, version: e.target.value })}
                  placeholder="1.4.2"
                  required
                />
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Channel">
                <Select
                  value={editing.channel}
                  onChange={(e) => setEditing({ ...editing, channel: e.target.value })}
                >
                  <option value="stable">Stable</option>
                  <option value="beta">Beta</option>
                </Select>
              </Field>
              <Field label={`Rollout — ${editing.rolloutPct ?? 100}%`}>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={editing.rolloutPct ?? 100}
                  onChange={(e) => setEditing({ ...editing, rolloutPct: Number(e.target.value) })}
                  className="h-10 w-full accent-[hsl(var(--primary))]"
                />
              </Field>
            </div>
            <Field label="Release notes">
              <Textarea
                value={editing.notes ?? ""}
                onChange={(e) => setEditing({ ...editing, notes: e.target.value })}
                placeholder="What's new in this build…"
              />
            </Field>
            <div className="flex items-center justify-between rounded-xl border border-border bg-background/40 px-3 py-2">
              <div>
                <p className="text-sm font-medium">Mandatory (force update)</p>
                <p className="text-xs text-muted-foreground">Blocks the client until updated.</p>
              </div>
              <Switch
                checked={editing.mandatory ?? false}
                onChange={(v) => setEditing({ ...editing, mandatory: v })}
              />
            </div>
            <ConfirmBar
              onCancel={() => setEditing(null)}
              onConfirm={save}
              confirmLabel={editing.id ? "Save changes" : "Publish"}
              loading={saveMut.isPending}
            />
            <button type="submit" className="hidden" aria-hidden="true" tabIndex={-1} />
          </form>
        )}
      </Modal>

      <Modal
        open={!!deleting}
        onClose={() => setDeleting(null)}
        title="Delete release?"
        description={deleting ? `${deleting.platform} v${deleting.version}` : ""}
      >
        <p className="text-sm text-muted-foreground">
          Clients will fall back to the previous version on this channel.
        </p>
        <ConfirmBar
          destructive
          confirmLabel="Delete release"
          loading={deleteMut.isPending}
          onCancel={() => setDeleting(null)}
          onConfirm={() => deleting && deleteMut.mutate(deleting)}
        />
      </Modal>
    </div>
  );
}
