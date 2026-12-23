import { PageHeader, QueryState } from "@/components/page";
import { CouponChip } from "@/components/preview/storefront-cards";
import { type FieldDef, DiffPreview } from "@/components/ui/diff-preview";
import { ConfirmBar, Modal } from "@/components/ui/modal";
import { Badge, Button, Card, Field, Input, Select, StatePanel, Switch } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { ApiError, api } from "@/lib/api";
import type { Coupon, CouponType } from "@/lib/types";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Eye, Pencil, Plus, TicketPercent, Trash2 } from "lucide-react";
import { type FormEvent, useState } from "react";

const TYPES: { value: CouponType; label: string }[] = [
  { value: "percent", label: "% off" },
  { value: "fixed", label: "₹ off" },
  { value: "free_shipping", label: "Free shipping" },
  { value: "bxgy", label: "Buy X get Y" },
];

type CouponForm = Partial<Coupon>;
const empty = (): CouponForm => ({
  code: "",
  description: "",
  type: "percent",
  value: 10,
  minSubtotal: 0,
  active: true,
  applicableTo: "orders",
  planKey: null,
});

const COUPON_FIELDS: FieldDef<CouponForm>[] = [
  { key: "code", label: "Code" },
  { key: "description", label: "Description" },
  { key: "type", label: "Type" },
  { key: "value", label: "Value" },
  { key: "minSubtotal", label: "Min. subtotal" },
  { key: "applicableTo", label: "Applies to" },
  { key: "active", label: "Active" },
];

const SCOPES = [
  { value: "orders", label: "Storefront orders" },
  { value: "subscriptions", label: "Seller subscriptions" },
  { value: "both", label: "Both" },
] as const;
const PLAN_OPTIONS = [
  { value: "", label: "Any plan" },
  { value: "business_seller", label: "Business Seller" },
  { value: "ai_cogni", label: "AI Cogni" },
] as const;

function summarize(c: Coupon): string {
  if (c.type === "percent") return `${c.value}% off${c.maxDiscount ? ` (max ₹${c.maxDiscount})` : ""}`;
  if (c.type === "fixed") return `₹${c.value} off`;
  if (c.type === "free_shipping") return "Free shipping";
  return `Buy ${c.buyQty ?? 1} get ${c.getQty ?? 1}`;
}

export function CouponsPage() {
  const qc = useQueryClient();
  const toast = useToast();
  const couponsQ = useQuery({ queryKey: ["coupons"], queryFn: () => api.coupons() });

  const [editing, setEditing] = useState<CouponForm | null>(null);
  const [previewing, setPreviewing] = useState(false);
  const [deleting, setDeleting] = useState<Coupon | null>(null);

  const invalidate = () => qc.invalidateQueries({ queryKey: ["coupons"] });
  const onError = (e: unknown) =>
    toast.error(e instanceof ApiError ? e.message : "Something went wrong. Are you signed in as admin?");

  const saveMut = useMutation({
    mutationFn: (c: CouponForm) => (c.id ? api.updateCoupon(c.id, c) : api.createCoupon(c)),
    onSuccess: (_d, c) => {
      toast.success(c.id ? "Coupon updated." : "Coupon created.");
      setEditing(null);
      invalidate();
    },
    onError,
  });
  const toggleMut = useMutation({
    mutationFn: (c: Coupon) => api.updateCoupon(c.id, { active: !c.active }),
    onSuccess: invalidate,
    onError,
  });
  const deleteMut = useMutation({
    mutationFn: (c: Coupon) => api.deleteCoupon(c.id),
    onSuccess: () => {
      toast.success("Coupon removed.");
      setDeleting(null);
      invalidate();
    },
    onError,
  });

  const coupons = couponsQ.data ?? [];
  const save = () => editing && saveMut.mutate(editing);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    save();
  };
  const isPercent = editing?.type === "percent";
  const isFixed = editing?.type === "fixed";
  const isBxgy = editing?.type === "bxgy";

  return (
    <div>
      <PageHeader
        title="Coupons"
        description="Promo codes redeemed at the storefront cart — percentage, flat, free-shipping and BXGY."
        actions={
          <Button variant="aurora" onClick={() => setEditing(empty())}>
            <Plus /> New coupon
          </Button>
        }
      />

      <QueryState isLoading={couponsQ.isLoading} error={couponsQ.error}>
        {coupons.length === 0 ? (
          <StatePanel title="No coupons yet" icon={<TicketPercent />}>
            Create your first promo code for the storefront.
          </StatePanel>
        ) : (
          <div className="space-y-2.5">
            {coupons.map((c) => (
              <Card key={c.id} className="flex items-center gap-4 p-4">
                <div className="grid size-12 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-violet-500/30 to-fuchsia-500/30">
                  <TicketPercent className="size-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <p className="font-mono font-semibold tracking-wide">{c.code}</p>
                    <Badge tone={c.active ? "success" : "muted"}>{c.active ? "Live" : "Off"}</Badge>
                    <Badge tone="accent">{summarize(c)}</Badge>
                    {(c.applicableTo === "subscriptions" || c.applicableTo === "both") && (
                      <Badge tone="primary">
                        {c.applicableTo === "both" ? "Orders + Subs" : "Subscriptions"}
                        {c.planKey ? ` · ${c.planKey === "ai_cogni" ? "AI Cogni" : "Business"}` : ""}
                      </Badge>
                    )}
                  </div>
                  <p className="truncate text-sm text-muted-foreground">
                    {c.description || "—"}
                    {c.minSubtotal ? ` · min ₹${c.minSubtotal.toLocaleString("en-IN")}` : ""}
                    {c.usageLimit ? ` · ${c.usedCount}/${c.usageLimit} used` : ` · ${c.usedCount} used`}
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  <Switch checked={c.active} onChange={() => toggleMut.mutate(c)} label="Active" />
                  <Button variant="ghost" size="icon" onClick={() => setEditing(c)} aria-label="Edit">
                    <Pencil />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="text-destructive"
                    onClick={() => setDeleting(c)}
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
        title={editing?.id ? "Edit coupon" : "New coupon"}
        description="Storefront promo code."
      >
        {editing && (
          <form onSubmit={submit} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <Field label="Code">
                <Input
                  value={editing.code ?? ""}
                  onChange={(e) => setEditing({ ...editing, code: e.target.value.toUpperCase() })}
                  placeholder="WELCOME10"
                  className="font-mono"
                  required
                />
              </Field>
              <Field label="Type">
                <Select
                  value={editing.type ?? "percent"}
                  onChange={(e) => setEditing({ ...editing, type: e.target.value as CouponType })}
                >
                  {TYPES.map((t) => (
                    <option key={t.value} value={t.value}>
                      {t.label}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>
            <Field label="Description">
              <Input
                value={editing.description ?? ""}
                onChange={(e) => setEditing({ ...editing, description: e.target.value })}
                placeholder="10% off your first order"
              />
            </Field>

            <div className="grid grid-cols-2 gap-3">
              <Field label="Redeemable for">
                <Select
                  value={editing.applicableTo ?? "orders"}
                  onChange={(e) =>
                    setEditing({ ...editing, applicableTo: e.target.value as Coupon["applicableTo"] })
                  }
                >
                  {SCOPES.map((s) => (
                    <option key={s.value} value={s.value}>
                      {s.label}
                    </option>
                  ))}
                </Select>
              </Field>
              {(editing.applicableTo === "subscriptions" || editing.applicableTo === "both") && (
                <Field label="Plan" hint="Limit to one plan">
                  <Select
                    value={editing.planKey ?? ""}
                    onChange={(e) =>
                      setEditing({ ...editing, planKey: e.target.value ? e.target.value : null })
                    }
                  >
                    {PLAN_OPTIONS.map((p) => (
                      <option key={p.value} value={p.value}>
                        {p.label}
                      </option>
                    ))}
                  </Select>
                </Field>
              )}
            </div>

            {(isPercent || isFixed) && (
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
            )}

            {isBxgy && (
              <div className="grid grid-cols-2 gap-3">
                <Field label="Buy quantity">
                  <Input
                    type="number"
                    value={String(editing.buyQty ?? 2)}
                    onChange={(e) => setEditing({ ...editing, buyQty: Number(e.target.value) || 1 })}
                  />
                </Field>
                <Field label="Get free">
                  <Input
                    type="number"
                    value={String(editing.getQty ?? 1)}
                    onChange={(e) => setEditing({ ...editing, getQty: Number(e.target.value) || 1 })}
                  />
                </Field>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <Field label="Min subtotal (₹)" hint="0 = no minimum">
                <Input
                  type="number"
                  value={String(editing.minSubtotal ?? 0)}
                  onChange={(e) => setEditing({ ...editing, minSubtotal: Number(e.target.value) || 0 })}
                />
              </Field>
              <Field label="Usage limit" hint="Blank = unlimited">
                <Input
                  type="number"
                  value={String(editing.usageLimit ?? "")}
                  onChange={(e) =>
                    setEditing({ ...editing, usageLimit: e.target.value ? Number(e.target.value) : null })
                  }
                />
              </Field>
            </div>

            <div className="flex items-center justify-between rounded-xl border border-border bg-background/40 px-3 py-2">
              <span className="text-sm font-medium">Active on storefront</span>
              <Switch checked={editing.active ?? true} onChange={(v) => setEditing({ ...editing, active: v })} />
            </div>

            <Button
              type="button"
              variant="outline"
              className="w-full"
              onClick={() => setPreviewing(true)}
            >
              <Eye /> Preview changes
            </Button>
            <ConfirmBar
              onCancel={() => setEditing(null)}
              onConfirm={save}
              confirmLabel={editing.id ? "Save changes" : "Create coupon"}
              loading={saveMut.isPending}
            />
            <button type="submit" className="hidden" aria-hidden="true" tabIndex={-1} />
          </form>
        )}
      </Modal>

      {/* Before / after preview */}
      <Modal
        open={previewing && !!editing}
        onClose={() => setPreviewing(false)}
        title="Preview changes"
        description="Before vs after — how this coupon appears to shoppers."
        className="max-w-4xl"
      >
        {editing && (
          <div className="space-y-5">
            <DiffPreview
              before={editing.id ? ((coupons.find((c) => c.id === editing.id) as CouponForm) ?? null) : null}
              after={editing}
              fields={COUPON_FIELDS}
              render={(v) => <CouponChip coupon={v} />}
            />
            <ConfirmBar
              onCancel={() => setPreviewing(false)}
              onConfirm={() => {
                setPreviewing(false);
                save();
              }}
              confirmLabel={editing.id ? "Save changes" : "Create coupon"}
              loading={saveMut.isPending}
            />
          </div>
        )}
      </Modal>

      <Modal open={!!deleting} onClose={() => setDeleting(null)} title="Delete coupon?" description={deleting?.code}>
        <p className="text-sm text-muted-foreground">
          Shoppers will no longer be able to redeem this code. This can't be undone.
        </p>
        <ConfirmBar
          destructive
          confirmLabel="Delete coupon"
          loading={deleteMut.isPending}
          onCancel={() => setDeleting(null)}
          onConfirm={() => deleting && deleteMut.mutate(deleting)}
        />
      </Modal>
    </div>
  );
}
