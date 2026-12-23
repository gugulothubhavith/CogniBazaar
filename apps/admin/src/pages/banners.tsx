import { PageHeader, QueryState } from "@/components/page";
import { BannerCard } from "@/components/preview/storefront-cards";
import { type FieldDef, DiffPreview } from "@/components/ui/diff-preview";
import { ImageInput } from "@/components/ui/image-input";
import { ConfirmBar, Modal } from "@/components/ui/modal";
import {
  Badge,
  Button,
  Card,
  Field,
  Input,
  Select,
  StatePanel,
  Switch,
} from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { ApiError, api } from "@/lib/api";
import { cn, formatDate } from "@/lib/cn";
import type { Banner } from "@/lib/types";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Eye, GalleryHorizontalEnd, Pencil, Plus, Trash2 } from "lucide-react";
import { type FormEvent, useState } from "react";
import { PagePreview } from "@/components/preview/page-preview";

const BANNER_FIELDS: FieldDef<BannerForm>[] = [
  { key: "title", label: "Title" },
  { key: "subtitle", label: "Subtitle" },
  { key: "cta", label: "CTA label" },
  { key: "href", label: "Link" },
  { key: "placement", label: "Placement" },
  { key: "gradient", label: "Gradient" },
  { key: "image", label: "Image" },
  { key: "active", label: "Active" },
  { key: "sortOrder", label: "Sort order" },
];

const PLACEMENTS = ["announcement", "hero", "strip", "category"] as const;

const GRADIENTS = [
  "from-violet-500/30 to-indigo-500/30",
  "from-pink-500/30 to-rose-500/30",
  "from-amber-500/30 to-orange-500/30",
  "from-green-500/30 to-emerald-500/30",
  "from-fuchsia-500/30 to-pink-500/30",
  "from-cyan-500/30 to-sky-500/30",
  "from-blue-500/30 to-indigo-500/30",
  "from-purple-500/30 to-violet-500/30",
];

type BannerForm = Partial<Banner>;
const emptyBanner = (placement: string): BannerForm => ({
  title: "",
  subtitle: "",
  image: "",
  href: "",
  cta: "",
  placement,
  gradient: GRADIENTS[0],
  active: true,
  sortOrder: 0,
  startsAt: null,
  endsAt: null,
});

// <input type="datetime-local"> needs "yyyy-MM-ddThh:mm" (local, no tz).
function toLocalInput(iso?: string | null) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
function fromLocalInput(value: string) {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

export function BannersPage() {
  const qc = useQueryClient();
  const toast = useToast();
  const [placement, setPlacement] = useState("announcement");
  const bannersQ = useQuery({
    queryKey: ["banners", placement],
    queryFn: () => api.banners(placement),
  });

  const [editing, setEditing] = useState<BannerForm | null>(null);
  const [previewing, setPreviewing] = useState(false);
  const [deleting, setDeleting] = useState<Banner | null>(null);

  const invalidate = () => qc.invalidateQueries({ queryKey: ["banners"] });
  const onError = (e: unknown) =>
    toast.error(
      e instanceof ApiError ? e.message : "Something went wrong. Are you signed in as admin?",
    );

  const saveMut = useMutation({
    mutationFn: (b: BannerForm) => (b.id ? api.updateBanner(b.id, b) : api.createBanner(b)),
    onSuccess: (_d, b) => {
      toast.success(b.id ? "Banner updated." : "Banner created.");
      setEditing(null);
      invalidate();
    },
    onError,
  });

  const toggleMut = useMutation({
    mutationFn: (b: Banner) => api.updateBanner(b.id, { active: !b.active }),
    onSuccess: invalidate,
    onError,
  });

  const deleteMut = useMutation({
    mutationFn: (b: Banner) => api.deleteBanner(b.id),
    onSuccess: () => {
      toast.success("Banner removed.");
      setDeleting(null);
      invalidate();
    },
    onError,
  });

  const banners = bannersQ.data ?? [];

  function save() {
    if (!editing) return;
    saveMut.mutate({ ...editing, placement });
  }
  function submit(e: FormEvent) {
    e.preventDefault();
    save();
  }

  return (
    <div>
      <PageHeader
        title="Banners"
        description="Hero, strip and category banners with optional scheduling. Rendered live on the storefront."
        actions={
          <div className="flex items-center gap-2">
            <Select
              value={placement}
              onChange={(e) => setPlacement(e.target.value)}
              className="w-36 capitalize"
            >
              {PLACEMENTS.map((p) => (
                <option key={p} value={p} className="capitalize">
                  {p}
                </option>
              ))}
            </Select>
            <Button variant="aurora" onClick={() => setEditing(emptyBanner(placement))}>
              <Plus /> New banner
            </Button>
          </div>
        }
      />

      <div className="mb-5">
        <PagePreview
          routes={[{ path: "/", label: "Home page" }, { path: "/deals", label: "Deals" }]}
          note="Hero and strip banners render across the top of these pages."
        />
      </div>

      <QueryState isLoading={bannersQ.isLoading} error={bannersQ.error}>
        {banners.length === 0 ? (
          <StatePanel title="No banners here yet" icon={<GalleryHorizontalEnd />}>
            Create a banner for the <span className="capitalize">{placement}</span> placement.
          </StatePanel>
        ) : (
          <div className="space-y-2.5">
            {banners.map((b) => (
              <Card key={b.id} className="flex items-center gap-4 overflow-hidden p-0">
                <div
                  className={cn(
                    "flex h-20 w-32 shrink-0 flex-col justify-end bg-gradient-to-br p-3",
                    b.gradient ?? GRADIENTS[0],
                  )}
                >
                  <p className="line-clamp-1 text-xs font-bold">{b.title}</p>
                </div>
                <div className="min-w-0 flex-1 py-3">
                  <div className="flex items-center gap-2">
                    <p className="truncate font-medium">{b.title}</p>
                    <Badge tone={b.active ? "success" : "muted"}>
                      {b.active ? "Live" : "Off"}
                    </Badge>
                    {(b.startsAt || b.endsAt) && (
                      <Badge tone="accent">
                        {b.startsAt ? formatDate(b.startsAt) : "…"} →{" "}
                        {b.endsAt ? formatDate(b.endsAt) : "…"}
                      </Badge>
                    )}
                  </div>
                  {b.subtitle && (
                    <p className="truncate text-sm text-muted-foreground">{b.subtitle}</p>
                  )}
                </div>
                <div className="flex items-center gap-1 px-3">
                  <Switch checked={b.active} onChange={() => toggleMut.mutate(b)} label="Active" />
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => setEditing(b)}
                    aria-label="Edit"
                  >
                    <Pencil />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="text-destructive"
                    onClick={() => setDeleting(b)}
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

      {/* Create / edit modal */}
      <Modal
        open={!!editing}
        onClose={() => setEditing(null)}
        title={editing?.id ? "Edit banner" : "New banner"}
        description="Scheduled promo banners for the storefront."
      >
        {editing && (
          <form onSubmit={submit} className="space-y-4">
            <Field label="Title">
              <Input
                value={editing.title ?? ""}
                onChange={(e) => setEditing({ ...editing, title: e.target.value })}
                required
              />
            </Field>
            <Field label="Subtitle">
              <Input
                value={editing.subtitle ?? ""}
                onChange={(e) => setEditing({ ...editing, subtitle: e.target.value })}
              />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Link (href)">
                <Input
                  value={editing.href ?? ""}
                  onChange={(e) => setEditing({ ...editing, href: e.target.value })}
                  placeholder="/category/electronics"
                />
              </Field>
              <Field label="CTA label">
                <Input
                  value={editing.cta ?? ""}
                  onChange={(e) => setEditing({ ...editing, cta: e.target.value })}
                  placeholder="Shop now"
                />
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Placement">
                <Select
                  value={editing.placement ?? placement}
                  onChange={(e) => setEditing({ ...editing, placement: e.target.value })}
                  className="capitalize"
                >
                  {PLACEMENTS.map((p) => (
                    <option key={p} value={p} className="capitalize">
                      {p}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Sort order">
                <Input
                  type="number"
                  value={String(editing.sortOrder ?? 0)}
                  onChange={(e) =>
                    setEditing({ ...editing, sortOrder: Number(e.target.value) || 0 })
                  }
                />
              </Field>
            </div>
            <Field label="Image">
              <ImageInput
                value={editing.image}
                onChange={(url) => setEditing({ ...editing, image: url })}
              />
            </Field>
            <Field label="Gradient">
              <div className="grid grid-cols-4 gap-2">
                {GRADIENTS.map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setEditing({ ...editing, gradient: g })}
                    className={cn(
                      "h-9 rounded-lg bg-gradient-to-br ring-offset-2 ring-offset-background",
                      g,
                      editing.gradient === g && "ring-2 ring-primary",
                    )}
                    aria-label={g}
                  />
                ))}
              </div>
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Starts at" hint="Optional — when the banner goes live">
                <Input
                  type="datetime-local"
                  value={toLocalInput(editing.startsAt)}
                  onChange={(e) =>
                    setEditing({ ...editing, startsAt: fromLocalInput(e.target.value) })
                  }
                />
              </Field>
              <Field label="Ends at" hint="Optional — when it stops showing">
                <Input
                  type="datetime-local"
                  value={toLocalInput(editing.endsAt)}
                  onChange={(e) =>
                    setEditing({ ...editing, endsAt: fromLocalInput(e.target.value) })
                  }
                />
              </Field>
            </div>

            <div className="flex items-center justify-between rounded-xl border border-border bg-background/40 px-3 py-2">
              <span className="text-sm font-medium">Active on storefront</span>
              <Switch
                checked={editing.active ?? true}
                onChange={(v) => setEditing({ ...editing, active: v })}
              />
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
              confirmLabel={editing.id ? "Save changes" : "Create banner"}
              loading={saveMut.isPending}
            />
            {/* Hidden submit so Enter key triggers the form. */}
            <button type="submit" className="hidden" aria-hidden="true" tabIndex={-1} />
          </form>
        )}
      </Modal>

      {/* Before / after preview */}
      <Modal
        open={previewing && !!editing}
        onClose={() => setPreviewing(false)}
        title="Preview changes"
        description="Before vs after — how this banner appears on the storefront."
        className="max-w-4xl"
      >
        {editing && (
          <div className="space-y-5">
            <DiffPreview
              before={
                editing.id ? ((banners.find((b) => b.id === editing.id) as BannerForm) ?? null) : null
              }
              after={editing}
              fields={BANNER_FIELDS}
              render={(v) => <BannerCard banner={v} />}
            />
            <ConfirmBar
              onCancel={() => setPreviewing(false)}
              onConfirm={() => {
                setPreviewing(false);
                save();
              }}
              confirmLabel={editing.id ? "Save changes" : "Create banner"}
              loading={saveMut.isPending}
            />
          </div>
        )}
      </Modal>

      {/* Delete confirm */}
      <Modal
        open={!!deleting}
        onClose={() => setDeleting(null)}
        title="Delete banner?"
        description={deleting?.title}
      >
        <p className="text-sm text-muted-foreground">
          This removes the banner from the storefront. This can't be undone.
        </p>
        <ConfirmBar
          destructive
          confirmLabel="Delete banner"
          loading={deleteMut.isPending}
          onCancel={() => setDeleting(null)}
          onConfirm={() => deleting && deleteMut.mutate(deleting)}
        />
      </Modal>
    </div>
  );
}
