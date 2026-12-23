import { PageHeader, QueryState } from "@/components/page";
import { ConfirmBar, Modal } from "@/components/ui/modal";
import { Badge, Button, Card, Field, Input, StatePanel, Switch } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { ApiError, api } from "@/lib/api";
import type { FeatureFlag } from "@/lib/types";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, ToggleRight, Trash2 } from "lucide-react";
import { type FormEvent, useState } from "react";

export function FlagsPage() {
  const qc = useQueryClient();
  const toast = useToast();
  const flagsQ = useQuery({ queryKey: ["flags"], queryFn: api.flags });

  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({ key: "", description: "", enabled: false });
  const [deleting, setDeleting] = useState<FeatureFlag | null>(null);

  const invalidate = () => qc.invalidateQueries({ queryKey: ["flags"] });
  const onError = (e: unknown) =>
    toast.error(
      e instanceof ApiError ? e.message : "Action failed — check you're signed in as admin.",
    );

  const toggleMut = useMutation({
    mutationFn: (f: FeatureFlag) => api.setFlag(f.id, !f.enabled),
    // Optimistic toggle for instant feedback.
    onMutate: async (f) => {
      await qc.cancelQueries({ queryKey: ["flags"] });
      const prev = qc.getQueryData<FeatureFlag[]>(["flags"]);
      qc.setQueryData<FeatureFlag[]>(["flags"], (old) =>
        (old ?? []).map((x) => (x.id === f.id ? { ...x, enabled: !x.enabled } : x)),
      );
      return { prev };
    },
    onError: (e, _f, ctx) => {
      if (ctx?.prev) qc.setQueryData(["flags"], ctx.prev);
      onError(e);
    },
    onSettled: invalidate,
  });

  const createMut = useMutation({
    mutationFn: () => api.upsertFlag(form),
    onSuccess: () => {
      toast.success("Feature flag saved.");
      setCreating(false);
      setForm({ key: "", description: "", enabled: false });
      invalidate();
    },
    onError,
  });

  const deleteMut = useMutation({
    mutationFn: (f: FeatureFlag) => api.deleteFlag(f.id),
    onSuccess: () => {
      toast.success("Flag deleted.");
      setDeleting(null);
      invalidate();
    },
    onError,
  });

  function submit(e: FormEvent) {
    e.preventDefault();
    createMut.mutate();
  }

  const flags = flagsQ.data ?? [];

  return (
    <div>
      <PageHeader
        title="Feature flags"
        description="Remote config the storefront reads at runtime. Toggle features without a redeploy."
        actions={
          <Button variant="aurora" onClick={() => setCreating(true)}>
            <Plus /> New flag
          </Button>
        }
      />

      <QueryState isLoading={flagsQ.isLoading} error={flagsQ.error}>
        {flags.length === 0 ? (
          <StatePanel title="No feature flags yet" icon={<ToggleRight />}>
            Create your first flag to gate a storefront feature.
          </StatePanel>
        ) : (
          <div className="space-y-2.5">
            {flags.map((f) => (
              <Card key={f.id} className="flex items-center gap-4 p-4">
                <Switch checked={f.enabled} onChange={() => toggleMut.mutate(f)} label={f.key} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <code className="font-mono text-sm font-semibold">{f.key}</code>
                    <Badge tone={f.enabled ? "success" : "muted"}>
                      {f.enabled ? "Live" : "Off"}
                    </Badge>
                  </div>
                  {f.description && (
                    <p className="truncate text-sm text-muted-foreground">{f.description}</p>
                  )}
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  className="text-destructive"
                  onClick={() => setDeleting(f)}
                  aria-label="Delete flag"
                >
                  <Trash2 />
                </Button>
              </Card>
            ))}
          </div>
        )}
      </QueryState>

      <Modal
        open={creating}
        onClose={() => setCreating(false)}
        title="New feature flag"
        description="Keys are unique; re-using a key updates it."
      >
        <form onSubmit={submit} className="space-y-4">
          <Field label="Key" hint="lower_snake_case, e.g. ai_recommendations">
            <Input
              value={form.key}
              onChange={(e) =>
                setForm({ ...form, key: e.target.value.replace(/\s+/g, "_").toLowerCase() })
              }
              placeholder="new_feature_key"
              required
            />
          </Field>
          <Field label="Description">
            <Input
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="What does this gate?"
            />
          </Field>
          <div className="flex items-center justify-between rounded-xl border border-border bg-background/40 px-3 py-2">
            <span className="text-sm font-medium">Enable immediately</span>
            <Switch checked={form.enabled} onChange={(v) => setForm({ ...form, enabled: v })} />
          </div>
          <ConfirmBar
            onCancel={() => setCreating(false)}
            onConfirm={() => createMut.mutate()}
            confirmLabel="Save flag"
            loading={createMut.isPending}
          />
          <button type="submit" className="hidden" aria-hidden="true" tabIndex={-1} />
        </form>
      </Modal>

      <Modal
        open={!!deleting}
        onClose={() => setDeleting(null)}
        title="Delete feature flag?"
        description={deleting?.key}
      >
        <p className="text-sm text-muted-foreground">
          The storefront will stop receiving this flag. This can't be undone.
        </p>
        <ConfirmBar
          destructive
          confirmLabel="Delete flag"
          loading={deleteMut.isPending}
          onCancel={() => setDeleting(null)}
          onConfirm={() => deleting && deleteMut.mutate(deleting)}
        />
      </Modal>
    </div>
  );
}
