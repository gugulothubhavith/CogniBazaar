import { PageHeader, QueryState } from "@/components/page";
import { ConfirmBar, Modal } from "@/components/ui/modal";
import { Badge, Button, Card, Field, Input, Select, StatePanel, Switch } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { ApiError, api } from "@/lib/api";
import type { Discount } from "@/lib/types";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Layers, Pencil, Percent, Plus, Sparkles, Trash2 } from "lucide-react";
import { type FormEvent, useState } from "react";

const SCOPES: { value: string; label: string }[] = [
  { value: "global", label: "Global" },
  { value: "category", label: "Category" },
  { value: "product", label: "Product" },
  { value: "seller", label: "Seller" },
  { value: "brand", label: "Brand" },
  { value: "time_based", label: "Time based" },
  { value: "dynamic", label: "Dynamic" },
  { value: "ai", label: "AI" },
  { value: "clearance", label: "Clearance" },
  { value: "demand", label: "Demand" },
];

const TYPES: { value: string; label: string }[] = [
  { value: "percent", label: "% off" },
  { value: "fixed", label: "₹ off" },
];

// Scopes that resolve against a target identifier — others apply automatically.
const TARGETED = new Set(["category", "product", "seller", "brand"]);
const TARGET_HINT: Record<string, string> = {
  category: "category slug",
  product: "productId",
  seller: "sellerId",
  brand: "brand",
};

type DiscountForm = Partial<Discount>;
const empty = (): DiscountForm => ({
  name: "",
  scope: "global",
  type: "percent",
  value: 10,
  target: "",
  minQty: 1,
  priority: 0,
  stackable: false,
  aiOptimized: false,
  active: true,
});

function valueLabel(d: Discount): string {
  return d.type === "percent" ? `${d.value}% off` : `₹${d.value} off`;
}

function scopeLabel(scope: string): string {
  return SCOPES.find((s) => s.value === scope)?.label ?? scope;
}

function fmtDate(iso?: string | null): string {
  if (!iso) return "";
  return new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

function dateWindow(d: Discount): string {
  if (d.startsAt && d.endsAt) return `${fmtDate(d.startsAt)} → ${fmtDate(d.endsAt)}`;
  if (d.startsAt) return `from ${fmtDate(d.startsAt)}`;
  if (d.endsAt) return `until ${fmtDate(d.endsAt)}`;
  return "Always on";
}

export function DiscountsPage() {
  const qc = useQueryClient();
  const toast = useToast();
  const [scopeFilter, setScopeFilter] = useState("");
  const discountsQ = useQuery({
    queryKey: ["discounts", scopeFilter],
    queryFn: () => api.discounts(scopeFilter || undefined),
  });

  const [editing, setEditing] = useState<DiscountForm | null>(null);
  const [deleting, setDeleting] = useState<Discount | null>(null);

  const invalidate = () => qc.invalidateQueries({ queryKey: ["discounts"] });
  const onError = (e: unknown) =>
    toast.error(e instanceof ApiError ? e.message : "Something went wrong. Are you signed in as admin?");

  const saveMut = useMutation({
    mutationFn: (d: DiscountForm) => (d.id ? api.updateDiscount(d.id, d) : api.createDiscount(d)),
    onSuccess: (_data, d) => {
      toast.success(d.id ? "Discount updated." : "Discount created.");
      setEditing(null);
      invalidate();
    },
    onError,
  });
  const toggleMut = useMutation({
    mutationFn: (d: Discount) => api.toggleDiscount(d.id),
    onSuccess: invalidate,
    onError,
  });
  const deleteMut = useMutation({
    mutationFn: (d: Discount) => api.deleteDiscount(d.id),
    onSuccess: () => {
      toast.success("Discount removed.");
      setDeleting(null);
      invalidate();
    },
    onError,
  });

  const discounts = discountsQ.data ?? [];
  const save = () => editing && saveMut.mutate(editing);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    save();
  };

  const scope = editing?.scope ?? "global";
  const isPercent = editing?.type === "percent";
  const showTarget = TARGETED.has(scope);

  return (
    <div>
      <PageHeader
        title="Discounts"
        description="The advanced discount engine — scoped, prioritised, stackable and AI-optimised price rules."
        actions={
          <div className="flex items-center gap-2">
            <Select
              value={scopeFilter}
              onChange={(e) => setScopeFilter(e.target.value)}
              className="w-44"
              aria-label="Filter by scope"
            >
              <option value="">All scopes</option>
              {SCOPES.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </Select>
            <Button variant="aurora" onClick={() => setEditing(empty())}>
              <Plus /> New discount
            </Button>
          </div>
        }
      />

      <Card className="mb-5 flex items-start gap-3 p-4">
        <div className="grid size-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-violet-500/30 to-fuchsia-500/30">
          <Sparkles className="size-4" />
        </div>
        <p className="text-sm text-muted-foreground">
          At checkout the engine resolves the <span className="font-semibold text-foreground">highest-priority</span>{" "}
          matching discount for each item, then layers on any rules marked{" "}
          <span className="font-semibold text-foreground">stackable</span>. AI-optimised rules tune their value from
          live demand signals.
        </p>
      </Card>

      <QueryState isLoading={discountsQ.isLoading} error={discountsQ.error}>
        {discounts.length === 0 ? (
          <StatePanel title="No discounts yet" icon={<Percent />}>
            Create your first pricing rule for the discount engine.
          </StatePanel>
        ) : (
          <div className="space-y-2.5">
            {discounts.map((d) => (
              <Card key={d.id} className="flex items-center gap-4 p-4">
                <div className="grid size-12 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-violet-500/30 to-fuchsia-500/30">
                  <Percent className="size-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-semibold tracking-tight">{d.name}</p>
                    <Badge tone="default">{scopeLabel(d.scope)}</Badge>
                    <Badge tone="accent">{valueLabel(d)}</Badge>
                    <Badge tone="primary">P{d.priority}</Badge>
                    {d.stackable && <Badge tone="success">Stackable</Badge>}
                    {d.aiOptimized && (
                      <Badge tone="warning">
                        <Sparkles className="size-3" /> AI
                      </Badge>
                    )}
                  </div>
                  <p className="truncate text-sm text-muted-foreground">
                    {d.target ? `${d.target} · ` : ""}
                    {dateWindow(d)}
                    {d.minQty > 1 ? ` · min qty ${d.minQty}` : ""}
                    {d.maxDiscount ? ` · max ₹${d.maxDiscount.toLocaleString("en-IN")}` : ""}
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  <Switch checked={d.active} onChange={() => toggleMut.mutate(d)} label="Active" />
                  <Button variant="ghost" size="icon" onClick={() => setEditing(d)} aria-label="Edit">
                    <Pencil />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="text-destructive"
                    onClick={() => setDeleting(d)}
                    aria-label="Delete"
                  >
                    <Trash2 />
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        )}
      </QueryState>

      <Modal
        open={!!editing}
        onClose={() => setEditing(null)}
        title={editing?.id ? "Edit discount" : "New discount"}
        description="A rule for the discount engine."
        className="max-w-2xl"
      >
        {editing && (
          <form onSubmit={submit} className="space-y-4">
            <Field label="Name">
              <Input
                value={editing.name ?? ""}
                onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                placeholder="Festive electronics blowout"
                required
              />
            </Field>

            <div className="grid grid-cols-2 gap-3">
              <Field label="Scope">
                <Select
                  value={scope}
                  onChange={(e) => setEditing({ ...editing, scope: e.target.value })}
                >
                  {SCOPES.map((s) => (
                    <option key={s.value} value={s.value}>
                      {s.label}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Type">
                <Select
                  value={editing.type ?? "percent"}
                  onChange={(e) => setEditing({ ...editing, type: e.target.value })}
                >
                  {TYPES.map((t) => (
                    <option key={t.value} value={t.value}>
                      {t.label}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>

            {showTarget && (
              <Field label="Target" hint={TARGET_HINT[scope]}>
                <Input
                  value={editing.target ?? ""}
                  onChange={(e) => setEditing({ ...editing, target: e.target.value })}
                  placeholder={TARGET_HINT[scope]}
                />
              </Field>
            )}

            <div className="grid grid-cols-2 gap-3">
              <Field label={isPercent ? "Percent (0–100)" : "Amount (₹)"}>
                <Input
                  type="number"
                  value={String(editing.value ?? 0)}
                  onChange={(e) => setEditing({ ...editing, value: Number(e.target.value) || 0 })}
                />
              </Field>
              {isPercent && (
                <Field label="Max discount (₹)" hint="Optional cap">
                  <Input
                    type="number"
                    value={String(editing.maxDiscount ?? "")}
                    onChange={(e) =>
                      setEditing({ ...editing, maxDiscount: e.target.value ? Number(e.target.value) : null })
                    }
                  />
                </Field>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Field label="Min quantity" hint="1 = applies to any cart">
                <Input
                  type="number"
                  value={String(editing.minQty ?? 1)}
                  onChange={(e) => setEditing({ ...editing, minQty: Number(e.target.value) || 1 })}
                />
              </Field>
              <Field label="Priority" hint="Higher wins when rules collide">
                <Input
                  type="number"
                  value={String(editing.priority ?? 0)}
                  onChange={(e) => setEditing({ ...editing, priority: Number(e.target.value) || 0 })}
                />
              </Field>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Field label="Starts at" hint="Optional">
                <Input
                  type="datetime-local"
                  value={editing.startsAt ? editing.startsAt.slice(0, 16) : ""}
                  onChange={(e) =>
                    setEditing({
                      ...editing,
                      startsAt: e.target.value ? new Date(e.target.value).toISOString() : null,
                    })
                  }
                />
              </Field>
              <Field label="Ends at" hint="Optional">
                <Input
                  type="datetime-local"
                  value={editing.endsAt ? editing.endsAt.slice(0, 16) : ""}
                  onChange={(e) =>
                    setEditing({
                      ...editing,
                      endsAt: e.target.value ? new Date(e.target.value).toISOString() : null,
                    })
                  }
                />
              </Field>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between rounded-xl border border-border bg-background/40 px-3 py-2">
                <span className="flex items-center gap-2 text-sm font-medium">
                  <Layers className="size-4 text-muted-foreground" /> Stackable with other rules
                </span>
                <Switch
                  checked={editing.stackable ?? false}
                  onChange={(v) => setEditing({ ...editing, stackable: v })}
                />
              </div>
              <div className="flex items-center justify-between rounded-xl border border-border bg-background/40 px-3 py-2">
                <span className="flex items-center gap-2 text-sm font-medium">
                  <Sparkles className="size-4 text-muted-foreground" /> AI-optimised value
                </span>
                <Switch
                  checked={editing.aiOptimized ?? false}
                  onChange={(v) => setEditing({ ...editing, aiOptimized: v })}
                />
              </div>
              <div className="flex items-center justify-between rounded-xl border border-border bg-background/40 px-3 py-2">
                <span className="text-sm font-medium">Active in the engine</span>
                <Switch checked={editing.active ?? true} onChange={(v) => setEditing({ ...editing, active: v })} />
              </div>
            </div>

            <ConfirmBar
              onCancel={() => setEditing(null)}
              onConfirm={save}
              confirmLabel={editing.id ? "Save changes" : "Create discount"}
              loading={saveMut.isPending}
            />
            <button type="submit" className="hidden" aria-hidden="true" tabIndex={-1} />
          </form>
        )}
      </Modal>

      <Modal open={!!deleting} onClose={() => setDeleting(null)} title="Delete discount?" description={deleting?.name}>
        <p className="text-sm text-muted-foreground">
          The engine will stop applying this rule immediately. This can't be undone.
        </p>
        <ConfirmBar
          destructive
          confirmLabel="Delete discount"
          loading={deleteMut.isPending}
          onCancel={() => setDeleting(null)}
          onConfirm={() => deleting && deleteMut.mutate(deleting)}
        />
      </Modal>
    </div>
  );
}
