import { PageHeader, QueryState } from "@/components/page";
import { Button, Card, Field, Input, Switch } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { ApiError, api } from "@/lib/api";
import type { AppSetting, Category } from "@/lib/types";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { IndianRupee, Layers, Percent, Power, Sparkles } from "lucide-react";
import { useEffect, useState } from "react";
import { PagePreview } from "@/components/preview/page-preview";

type FeeVal = { enabled: boolean; amount: number };
type CommissionVal = { enabled: boolean; defaultPct: number };
type ToggleVal = { enabled: boolean };

function valueOf<T>(settings: AppSetting[], key: string, fallback: T): T {
  const row = settings.find((s) => s.key === key);
  return row ? ({ ...fallback, ...(row.value as object) } as T) : fallback;
}

export function PlatformPage() {
  const qc = useQueryClient();
  const toast = useToast();
  const settingsQ = useQuery({ queryKey: ["settings"], queryFn: () => api.settings() });
  const settings = settingsQ.data ?? [];

  const invalidate = () => qc.invalidateQueries({ queryKey: ["settings"] });
  const onError = (e: unknown) =>
    toast.error(e instanceof ApiError ? e.message : "Couldn't save. Are you signed in as admin?");

  const saveMut = useMutation({
    mutationFn: ({ key, value }: { key: string; value: unknown }) => api.updateSetting(key, value),
    onSuccess: () => {
      toast.success("Setting saved.");
      invalidate();
    },
    onError,
  });

  // Local editable copy for the numeric inputs (fee amount, commission %).
  const fee = valueOf<FeeVal>(settings, "platform_fee", { enabled: true, amount: 2 });
  const commission = valueOf<CommissionVal>(settings, "commission", {
    enabled: true,
    defaultPct: 10,
  });
  const subsEnabled = valueOf<ToggleVal>(settings, "subscriptions_enabled", { enabled: true });
  const aiGating = valueOf<ToggleVal>(settings, "ai_gating_enabled", { enabled: true });

  const [feeAmount, setFeeAmount] = useState(String(fee.amount));
  const [defaultPct, setDefaultPct] = useState(String(commission.defaultPct));
  useEffect(() => setFeeAmount(String(fee.amount)), [fee.amount]);
  useEffect(() => setDefaultPct(String(commission.defaultPct)), [commission.defaultPct]);

  const save = (key: string, value: unknown) => saveMut.mutate({ key, value });

  // ── Per-category commission (editable here AND on the Categories page) ──
  const categoriesQ = useQuery({ queryKey: ["categories"], queryFn: api.categories });
  const categories = (categoriesQ.data ?? []) as Category[];
  const catMut = useMutation({
    mutationFn: (c: { slug: string; commissionPct?: number; commissionEnabled?: boolean }) =>
      api.updateCategory(c.slug, {
        commissionPct: c.commissionPct,
        commissionEnabled: c.commissionEnabled,
      }),
    onSuccess: () => {
      toast.success("Category commission saved.");
      qc.invalidateQueries({ queryKey: ["categories"] });
    },
    onError,
  });

  return (
    <div>
      <PageHeader
        title="Platform & fees"
        description="What the marketplace charges — the per-order platform fee, the global sale-commission fallback and the master on/off switches for subscriptions and AI gating. Company and legal details live under Company & legal identity."
      />

      <div className="mb-5">
        <PagePreview
          routes={[{ path: "/cart", label: "Cart" }, { path: "/checkout", label: "Checkout" }]}
          note="Fees and delivery charges are applied to the totals shown here."
        />
      </div>

      <QueryState isLoading={settingsQ.isLoading} error={settingsQ.error}>
        <div className="space-y-3">
          {/* Platform fee */}
          <Card className="p-5">
            <div className="flex items-start gap-4">
              <div className="grid size-11 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-emerald-500/30 to-teal-500/30">
                <IndianRupee className="size-5" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="font-display font-bold">Per-order platform fee</h2>
                  <Switch
                    checked={fee.enabled}
                    onChange={(v) =>
                      save("platform_fee", { ...fee, enabled: v, amount: Number(feeAmount) || 0 })
                    }
                    label="Charge fee"
                  />
                </div>
                <p className="mb-3 text-sm text-muted-foreground">
                  A flat fee added to every order total. Default ₹2.
                </p>
                <div className="flex items-end gap-2">
                  <div className="w-40">
                    <Field label="Fee amount (₹)">
                      <Input
                        type="number"
                        value={feeAmount}
                        onChange={(e) => setFeeAmount(e.target.value)}
                      />
                    </Field>
                  </div>
                  <Button
                    variant="outline"
                    loading={saveMut.isPending}
                    onClick={() => save("platform_fee", { ...fee, amount: Number(feeAmount) || 0 })}
                  >
                    Save amount
                  </Button>
                </div>
              </div>
            </div>
          </Card>

          {/* Global commission fallback */}
          <Card className="p-5">
            <div className="flex items-start gap-4">
              <div className="grid size-11 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-amber-500/30 to-orange-500/30">
                <Percent className="size-5" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="font-display font-bold">Sale commission</h2>
                  <Switch
                    checked={commission.enabled}
                    onChange={(v) =>
                      save("commission", {
                        ...commission,
                        enabled: v,
                        defaultPct: Number(defaultPct) || 0,
                      })
                    }
                    label="Charge commission"
                  />
                </div>
                <p className="mb-3 text-sm text-muted-foreground">
                  Fallback rate used when a category has no per-category commission. Set a custom
                  commission for each category on the Categories page.
                </p>
                <div className="flex items-end gap-2">
                  <div className="w-40">
                    <Field label="Default %">
                      <Input
                        type="number"
                        value={defaultPct}
                        onChange={(e) => setDefaultPct(e.target.value)}
                      />
                    </Field>
                  </div>
                  <Button
                    variant="outline"
                    loading={saveMut.isPending}
                    onClick={() =>
                      save("commission", { ...commission, defaultPct: Number(defaultPct) || 0 })
                    }
                  >
                    Save rate
                  </Button>
                </div>
              </div>
            </div>
          </Card>

          {/* Per-category commission — custom rate for each and every category */}
          <Card className="p-5">
            <div className="flex items-start gap-4">
              <div className="grid size-11 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-fuchsia-500/30 to-pink-500/30">
                <Layers className="size-5" />
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="font-display font-bold">Commission by category</h2>
                <p className="mb-3 text-sm text-muted-foreground">
                  Set a custom sale commission for each and every category. When a category's toggle
                  is on, its own rate is charged on sales; otherwise the Sale commission rate above
                  applies.
                </p>
                <QueryState isLoading={categoriesQ.isLoading} error={categoriesQ.error}>
                  <div className="space-y-1.5">
                    {categories.map((c) => (
                      <CategoryCommissionRow
                        key={c.id}
                        category={c}
                        saving={catMut.isPending}
                        onSave={(commissionPct, commissionEnabled) =>
                          catMut.mutate({ slug: c.slug, commissionPct, commissionEnabled })
                        }
                      />
                    ))}
                  </div>
                </QueryState>
              </div>
            </div>
          </Card>

          {/* Master toggles */}
          <Card className="p-5">
            <div className="flex items-start gap-4">
              <div className="grid size-11 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-violet-500/30 to-fuchsia-500/30">
                <Power className="size-5" />
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="mb-3 font-display font-bold">Master switches</h2>
                <div className="space-y-2">
                  <div className="flex items-center justify-between rounded-xl border border-border bg-background/40 px-3 py-2.5">
                    <div>
                      <p className="text-sm font-medium">Seller subscriptions & gating</p>
                      <p className="text-xs text-muted-foreground">
                        Require the Business Seller plan to publish products.
                      </p>
                    </div>
                    <Switch
                      checked={subsEnabled.enabled}
                      onChange={(v) => save("subscriptions_enabled", { enabled: v })}
                    />
                  </div>
                  <div className="flex items-center justify-between rounded-xl border border-border bg-background/40 px-3 py-2.5">
                    <div>
                      <p className="flex items-center gap-1.5 text-sm font-medium">
                        <Sparkles className="size-3.5" /> AI tools gating
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Require the AI Cogni plan to use seller AI tools.
                      </p>
                    </div>
                    <Switch
                      checked={aiGating.enabled}
                      onChange={(v) => save("ai_gating_enabled", { enabled: v })}
                    />
                  </div>
                </div>
              </div>
            </div>
          </Card>
        </div>
      </QueryState>
    </div>
  );
}

/** One editable row: a category's commission % + on/off, with its own Save. */
function CategoryCommissionRow({
  category,
  saving,
  onSave,
}: {
  category: Category;
  saving: boolean;
  onSave: (commissionPct: number, commissionEnabled: boolean) => void;
}) {
  const [pct, setPct] = useState(String(category.commissionPct ?? 10));
  const [enabled, setEnabled] = useState(Boolean(category.commissionEnabled));
  useEffect(() => setPct(String(category.commissionPct ?? 10)), [category.commissionPct]);
  useEffect(() => setEnabled(Boolean(category.commissionEnabled)), [category.commissionEnabled]);

  return (
    <div className="flex items-center gap-3 rounded-xl border border-border bg-background/40 px-3 py-2">
      <span className="grid size-8 shrink-0 place-items-center overflow-hidden rounded-lg bg-secondary text-base">
        {category.imageUrl ? (
          // biome-ignore lint/a11y/useAltText: decorative category thumbnail
          <img src={category.imageUrl} alt="" className="size-full object-cover" />
        ) : (
          category.emoji
        )}
      </span>
      <span className="min-w-0 flex-1 truncate text-sm font-medium">{category.name}</span>
      <div className="flex items-center gap-1">
        <Input
          type="number"
          value={pct}
          onChange={(e) => setPct(e.target.value)}
          className="h-9 w-20 text-right"
        />
        <span className="text-sm text-muted-foreground">%</span>
      </div>
      <Switch checked={enabled} onChange={setEnabled} label="Use this rate" />
      <Button
        variant="outline"
        size="sm"
        loading={saving}
        onClick={() => onSave(Number(pct) || 0, enabled)}
      >
        Save
      </Button>
    </div>
  );
}
