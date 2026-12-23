import { PageHeader, QueryState } from "@/components/page";
import { ConfirmBar, Modal } from "@/components/ui/modal";
import { Badge, Button, Card, Field, Input, StatePanel, Switch, Textarea } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { ApiError, api } from "@/lib/api";
import type { SubscriptionPlan } from "@/lib/types";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BadgeIndianRupee, Pencil, Sparkles, Store } from "lucide-react";
import { type FormEvent, useState } from "react";

type PlanForm = SubscriptionPlan;

export function SubscriptionsPage() {
  const qc = useQueryClient();
  const toast = useToast();
  const plansQ = useQuery({ queryKey: ["subscription-plans"], queryFn: () => api.subscriptionPlans() });
  const plans = plansQ.data ?? [];

  const [editing, setEditing] = useState<PlanForm | null>(null);

  const invalidate = () => qc.invalidateQueries({ queryKey: ["subscription-plans"] });
  const onError = (e: unknown) =>
    toast.error(e instanceof ApiError ? e.message : "Couldn't save. Are you signed in as admin?");

  const saveMut = useMutation({
    mutationFn: (p: PlanForm) =>
      api.updateSubscriptionPlan(p.key, {
        name: p.name,
        description: p.description,
        priceMonthly: p.priceMonthly,
        priceHalf: p.priceHalf,
        priceYearly: p.priceYearly,
        features: p.features,
        enabled: p.enabled,
        required: p.required,
      }),
    onSuccess: () => {
      toast.success("Plan saved.");
      setEditing(null);
      invalidate();
    },
    onError,
  });
  const toggleMut = useMutation({
    mutationFn: (p: SubscriptionPlan) => api.updateSubscriptionPlan(p.key, { enabled: !p.enabled }),
    onSuccess: invalidate,
    onError,
  });

  const save = () => editing && saveMut.mutate(editing);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    save();
  };

  return (
    <div>
      <PageHeader
        title="Seller subscription plans"
        description="Business Seller (required to sell) and AI Cogni (unlocks AI tools). Set pricing for 1 month / 6 months / 1 year and turn each plan on or off."
      />

      <QueryState isLoading={plansQ.isLoading} error={plansQ.error}>
        {plans.length === 0 ? (
          <StatePanel title="No plans found" icon={<Store />}>
            Run the database seed to create the Business Seller & AI Cogni plans.
          </StatePanel>
        ) : (
          <div className="grid gap-3 lg:grid-cols-2">
            {plans.map((p) => (
              <Card key={p.key} className="p-5">
                <div className="flex items-start gap-3">
                  <div className="grid size-11 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-violet-500/30 to-fuchsia-500/30">
                    {p.key === "ai_cogni" ? <Sparkles className="size-5" /> : <Store className="size-5" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <h2 className="font-display font-bold">{p.name}</h2>
                      <Badge tone={p.enabled ? "success" : "muted"}>{p.enabled ? "Live" : "Off"}</Badge>
                      {p.required && <Badge tone="warning">Required to sell</Badge>}
                    </div>
                    <p className="mt-0.5 line-clamp-2 text-sm text-muted-foreground">{p.description}</p>
                  </div>
                  <div className="flex items-center gap-1">
                    <Switch checked={p.enabled} onChange={() => toggleMut.mutate(p)} label="Enabled" />
                    <Button variant="ghost" size="icon" onClick={() => setEditing(p)} aria-label="Edit">
                      <Pencil />
                    </Button>
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-3 gap-2">
                  {[
                    { label: "1 month", val: p.priceMonthly },
                    { label: "6 months", val: p.priceHalf },
                    { label: "1 year", val: p.priceYearly },
                  ].map((t) => (
                    <div key={t.label} className="rounded-xl border border-border bg-background/40 p-3 text-center">
                      <p className="flex items-center justify-center gap-0.5 font-display text-lg font-bold">
                        <BadgeIndianRupee className="size-4" />
                        {t.val.toLocaleString("en-IN")}
                      </p>
                      <p className="text-xs text-muted-foreground">{t.label}</p>
                    </div>
                  ))}
                </div>

                {p.features.length > 0 && (
                  <ul className="mt-3 space-y-1 text-sm text-muted-foreground">
                    {p.features.map((f) => (
                      <li key={f} className="flex gap-2">
                        <span className="text-primary">✓</span>
                        {f}
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            ))}
          </div>
        )}
      </QueryState>

      <Modal
        open={!!editing}
        onClose={() => setEditing(null)}
        title={editing ? `Edit ${editing.name}` : "Edit plan"}
        description="Pricing, features and availability."
      >
        {editing && (
          <form onSubmit={submit} className="space-y-4">
            <Field label="Plan name">
              <Input
                value={editing.name}
                onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                required
              />
            </Field>
            <Field label="Description">
              <Textarea
                value={editing.description ?? ""}
                onChange={(e) => setEditing({ ...editing, description: e.target.value })}
                rows={2}
              />
            </Field>
            <div className="grid grid-cols-3 gap-3">
              <Field label="1 month (₹)">
                <Input
                  type="number"
                  value={String(editing.priceMonthly)}
                  onChange={(e) => setEditing({ ...editing, priceMonthly: Number(e.target.value) || 0 })}
                />
              </Field>
              <Field label="6 months (₹)">
                <Input
                  type="number"
                  value={String(editing.priceHalf)}
                  onChange={(e) => setEditing({ ...editing, priceHalf: Number(e.target.value) || 0 })}
                />
              </Field>
              <Field label="1 year (₹)">
                <Input
                  type="number"
                  value={String(editing.priceYearly)}
                  onChange={(e) => setEditing({ ...editing, priceYearly: Number(e.target.value) || 0 })}
                />
              </Field>
            </div>
            <Field label="Features" hint="One per line">
              <Textarea
                value={editing.features.join("\n")}
                onChange={(e) =>
                  setEditing({
                    ...editing,
                    features: e.target.value.split("\n").map((s) => s.trim()).filter(Boolean),
                  })
                }
                rows={4}
              />
            </Field>
            <div className="flex items-center justify-between rounded-xl border border-border bg-background/40 px-3 py-2">
              <span className="text-sm font-medium">Plan enabled (sellers can buy it)</span>
              <Switch checked={editing.enabled} onChange={(v) => setEditing({ ...editing, enabled: v })} />
            </div>
            <div className="flex items-center justify-between rounded-xl border border-border bg-background/40 px-3 py-2">
              <div>
                <p className="text-sm font-medium">Required to sell</p>
                <p className="text-xs text-muted-foreground">
                  When on, sellers must hold this plan to publish products.
                </p>
              </div>
              <Switch checked={editing.required} onChange={(v) => setEditing({ ...editing, required: v })} />
            </div>

            <ConfirmBar
              onCancel={() => setEditing(null)}
              onConfirm={save}
              confirmLabel="Save plan"
              loading={saveMut.isPending}
            />
            <button type="submit" className="hidden" aria-hidden="true" tabIndex={-1} />
          </form>
        )}
      </Modal>
    </div>
  );
}
