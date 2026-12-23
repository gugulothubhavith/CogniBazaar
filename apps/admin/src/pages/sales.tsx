import { PageHeader, QueryState } from "@/components/page";
import { ImageInput } from "@/components/ui/image-input";
import { ConfirmBar, Modal } from "@/components/ui/modal";
import { Badge, Button, Card, Field, Input, Select, StatePanel, Textarea } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { ApiError, api } from "@/lib/api";
import type { Sale } from "@/lib/types";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil, Plus, Sparkles, Tag, Trash2 } from "lucide-react";
import { type FormEvent, useState } from "react";
import { PagePreview } from "@/components/preview/page-preview";

type Opt = { value: string; label: string };

const KINDS: Opt[] = [
  { value: "big_billion", label: "Big Billion Days" },
  { value: "festival", label: "Festival" },
  { value: "diwali", label: "Diwali" },
  { value: "summer", label: "Summer" },
  { value: "winter", label: "Winter" },
  { value: "new_user", label: "New user" },
  { value: "clearance", label: "Clearance" },
  { value: "brand", label: "Brand" },
  { value: "category", label: "Category" },
  { value: "lightning", label: "Lightning" },
];

const STATUSES: Opt[] = [
  { value: "draft", label: "Draft" },
  { value: "scheduled", label: "Scheduled" },
  { value: "active", label: "Active" },
  { value: "paused", label: "Paused" },
  { value: "ended", label: "Ended" },
];

const THEME_PRESETS =
  "from-fuchsia-500 to-violet-600 · from-amber-400 to-orange-600 · from-emerald-400 to-teal-600 · from-rose-500 to-pink-600";

type StatusTone = "default" | "success" | "warning" | "muted" | "accent";
function statusTone(status: string): StatusTone {
  if (status === "active") return "success";
  if (status === "paused") return "warning";
  if (status === "ended") return "muted";
  if (status === "scheduled") return "accent";
  return "default";
}

const labelFor = (opts: Opt[], value: string): string =>
  opts.find((o) => o.value === value)?.label ?? value;

const toLocalInput = (iso?: string | null): string => (iso ? iso.slice(0, 16) : "");
const toIso = (local: string): string | null => (local ? new Date(local).toISOString() : null);

const fmtDate = (iso?: string | null): string =>
  iso ? new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "—";

type SaleForm = Partial<Sale>;
const empty = (): SaleForm => ({
  name: "",
  kind: "festival",
  theme: "from-fuchsia-500 to-violet-600",
  description: "",
  discountPct: 10,
  categories: "",
  productIds: "",
  sellerIds: "",
  regions: "",
  landingHeadline: "",
  landingSub: "",
  status: "draft",
});

export function SalesPage() {
  const qc = useQueryClient();
  const toast = useToast();
  const salesQ = useQuery({ queryKey: ["sales"], queryFn: () => api.sales() });

  const [editing, setEditing] = useState<SaleForm | null>(null);
  const [deleting, setDeleting] = useState<Sale | null>(null);

  const invalidate = () => qc.invalidateQueries({ queryKey: ["sales"] });
  const onError = (e: unknown) =>
    toast.error(e instanceof ApiError ? e.message : "Something went wrong. Are you signed in as admin?");

  const saveMut = useMutation({
    mutationFn: (s: SaleForm) => (s.id ? api.updateSale(s.id, s) : api.createSale(s)),
    onSuccess: (_d, s) => {
      toast.success(s.id ? "Sale updated." : "Sale created.");
      setEditing(null);
      invalidate();
    },
    onError,
  });
  const statusMut = useMutation({
    mutationFn: ({ s, status }: { s: Sale; status: string }) => api.setSaleStatus(s.id, status),
    onSuccess: invalidate,
    onError,
  });
  const deleteMut = useMutation({
    mutationFn: (s: Sale) => api.deleteSale(s.id),
    onSuccess: () => {
      toast.success("Sale removed.");
      setDeleting(null);
      invalidate();
    },
    onError,
  });

  const sales = salesQ.data ?? [];
  const save = () => editing && saveMut.mutate(editing);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    save();
  };

  return (
    <div>
      <PageHeader
        title="Sales"
        description="Mega sale events — Big Billion Days, festivals, clearance — with themed landing pages and storefront windows."
        actions={
          <Button variant="aurora" onClick={() => setEditing(empty())}>
            <Plus /> New sale
          </Button>
        }
      />

      <div className="mb-5">
        <PagePreview
          routes={[{ path: "/deals", label: "Deals" }, { path: "/category/electronics", label: "Category page" }]}
          note="A live sale changes the prices shown on these pages."
        />
      </div>

      <QueryState isLoading={salesQ.isLoading} error={salesQ.error}>
        {sales.length === 0 ? (
          <StatePanel title="No sales yet" icon={<Sparkles />}>
            Create your first mega sale event with a themed landing page.
          </StatePanel>
        ) : (
          <div className="space-y-3">
            {sales.map((s) => (
              <Card key={s.id} className="overflow-hidden">
                <div className={`flex flex-wrap items-center gap-3 bg-gradient-to-r ${s.theme} p-4 text-white`}>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-display text-lg font-bold tracking-tight">{s.name}</p>
                      <Badge tone="default" className="bg-white/20 text-white">
                        {s.discountPct}% off
                      </Badge>
                      <Badge tone="default" className="bg-white/20 text-white">
                        {labelFor(KINDS, s.kind)}
                      </Badge>
                    </div>
                    <p className="mt-1 truncate text-sm text-white/85">
                      <span className="font-mono">/sale/{s.slug}</span>
                      {` · ${fmtDate(s.startsAt)} → ${fmtDate(s.endsAt)}`}
                    </p>
                  </div>
                  <Badge tone={statusTone(s.status)}>{labelFor(STATUSES, s.status)}</Badge>
                </div>
                <div className="flex flex-wrap items-center gap-2 p-3">
                  <Tag className="size-4 text-muted-foreground" />
                  <p className="min-w-0 flex-1 truncate text-sm text-muted-foreground">
                    {s.description || s.landingHeadline || "No description"}
                  </p>
                  <Select
                    value={s.status}
                    onChange={(e) => statusMut.mutate({ s, status: e.target.value })}
                    className="h-9 w-auto"
                    aria-label="Sale status"
                  >
                    {STATUSES.map((st) => (
                      <option key={st.value} value={st.value}>
                        {st.label}
                      </option>
                    ))}
                  </Select>
                  <Button variant="ghost" size="icon" onClick={() => setEditing(s)} aria-label="Edit">
                    <Pencil />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="text-destructive"
                    onClick={() => setDeleting(s)}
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

      {/* Create / Edit */}
      <Modal
        open={!!editing}
        onClose={() => setEditing(null)}
        title={editing?.id ? "Edit sale" : "New sale"}
        description="Mega sale event + landing page."
        className="max-w-2xl"
      >
        {editing && (
          <form onSubmit={submit} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <Field label="Name">
                <Input
                  value={editing.name ?? ""}
                  onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                  placeholder="Big Billion Days"
                  required
                />
              </Field>
              <Field label="Kind">
                <Select
                  value={editing.kind ?? "festival"}
                  onChange={(e) => setEditing({ ...editing, kind: e.target.value })}
                >
                  {KINDS.map((k) => (
                    <option key={k.value} value={k.value}>
                      {k.label}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>

            {editing.id && editing.slug && (
              <Field label="Slug" hint="Auto-generated · public URL is /sale/<slug>">
                <Input value={editing.slug} readOnly className="font-mono text-muted-foreground" />
              </Field>
            )}

            <div className="grid grid-cols-2 gap-3">
              <Field label="Theme gradient" hint={`Presets: ${THEME_PRESETS}`}>
                <Input
                  value={editing.theme ?? ""}
                  onChange={(e) => setEditing({ ...editing, theme: e.target.value })}
                  placeholder="from-fuchsia-500 to-violet-600"
                />
              </Field>
              <Field label="Discount (%)">
                <Input
                  type="number"
                  value={String(editing.discountPct ?? 0)}
                  onChange={(e) => setEditing({ ...editing, discountPct: Number(e.target.value) || 0 })}
                />
              </Field>
            </div>

            <Field label="Description">
              <Textarea
                value={editing.description ?? ""}
                onChange={(e) => setEditing({ ...editing, description: e.target.value })}
                placeholder="The biggest shopping event of the year."
              />
            </Field>

            <div className="grid grid-cols-2 gap-3">
              <Field label="Landing headline">
                <Input
                  value={editing.landingHeadline ?? ""}
                  onChange={(e) => setEditing({ ...editing, landingHeadline: e.target.value })}
                  placeholder="Unbeatable deals are here"
                />
              </Field>
              <Field label="Landing subheading">
                <Input
                  value={editing.landingSub ?? ""}
                  onChange={(e) => setEditing({ ...editing, landingSub: e.target.value })}
                  placeholder="Up to 80% off across all categories"
                />
              </Field>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Field label="Categories" hint="comma-separated">
                <Input
                  value={editing.categories ?? ""}
                  onChange={(e) => setEditing({ ...editing, categories: e.target.value })}
                  placeholder="electronics, fashion"
                />
              </Field>
              <Field label="Product IDs" hint="comma-separated">
                <Input
                  value={editing.productIds ?? ""}
                  onChange={(e) => setEditing({ ...editing, productIds: e.target.value })}
                  placeholder="prod_1, prod_2"
                />
              </Field>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Field label="Seller IDs" hint="comma-separated">
                <Input
                  value={editing.sellerIds ?? ""}
                  onChange={(e) => setEditing({ ...editing, sellerIds: e.target.value })}
                  placeholder="seller_1, seller_2"
                />
              </Field>
              <Field label="Regions" hint="comma-separated">
                <Input
                  value={editing.regions ?? ""}
                  onChange={(e) => setEditing({ ...editing, regions: e.target.value })}
                  placeholder="IN-MH, IN-KA"
                />
              </Field>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Field label="Logo">
                <ImageInput
                  value={editing.logo}
                  onChange={(url) => setEditing({ ...editing, logo: url })}
                />
              </Field>
              <Field label="Banner">
                <ImageInput
                  value={editing.banner}
                  onChange={(url) => setEditing({ ...editing, banner: url })}
                />
              </Field>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Field label="Starts at">
                <Input
                  type="datetime-local"
                  value={toLocalInput(editing.startsAt)}
                  onChange={(e) => setEditing({ ...editing, startsAt: toIso(e.target.value) })}
                />
              </Field>
              <Field label="Ends at">
                <Input
                  type="datetime-local"
                  value={toLocalInput(editing.endsAt)}
                  onChange={(e) => setEditing({ ...editing, endsAt: toIso(e.target.value) })}
                />
              </Field>
            </div>

            <ConfirmBar
              onCancel={() => setEditing(null)}
              onConfirm={save}
              confirmLabel={editing.id ? "Save changes" : "Create sale"}
              loading={saveMut.isPending}
            />
            <button type="submit" className="hidden" aria-hidden="true" tabIndex={-1} />
          </form>
        )}
      </Modal>

      {/* Delete */}
      <Modal open={!!deleting} onClose={() => setDeleting(null)} title="Delete sale?" description={deleting?.name}>
        <p className="text-sm text-muted-foreground">
          The sale event and its landing page will be removed. Shoppers will no longer see it. This can't be undone.
        </p>
        <ConfirmBar
          destructive
          confirmLabel="Delete sale"
          loading={deleteMut.isPending}
          onCancel={() => setDeleting(null)}
          onConfirm={() => deleting && deleteMut.mutate(deleting)}
        />
      </Modal>
    </div>
  );
}
