import { PageHeader, QueryState } from "@/components/page";
import { AdCard } from "@/components/preview/storefront-cards";
import { type FieldDef, DiffPreview } from "@/components/ui/diff-preview";
import { ImageInput } from "@/components/ui/image-input";
import { ConfirmBar, Modal } from "@/components/ui/modal";
import { Button, Card, Field, Input, Select, Switch } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { ApiError, api } from "@/lib/api";
import { cn } from "@/lib/cn";
import type { Ad } from "@/lib/types";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Eye, Pencil, Plus, Trash2 } from "lucide-react";
import { type FormEvent, useState } from "react";
import { PagePreview } from "@/components/preview/page-preview";

const AD_FIELDS: FieldDef<AdForm>[] = [
  { key: "title", label: "Title" },
  { key: "subtitle", label: "Subtitle" },
  { key: "emoji", label: "Emoji" },
  { key: "image", label: "Image" },
  { key: "href", label: "Link" },
  { key: "gradient", label: "Gradient" },
  { key: "column", label: "Column" },
  { key: "active", label: "Active" },
];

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

type AdForm = Partial<Ad>;
const emptyAd = (column: number): AdForm => ({
  title: "",
  subtitle: "",
  emoji: "🛍️",
  href: "#",
  gradient: GRADIENTS[(column - 1) % GRADIENTS.length],
  placement: "home",
  column,
  active: true,
  sortOrder: 0,
});

function AdPreview({ ad }: { ad: AdForm }) {
  return (
    <div
      className={cn(
        "flex h-full flex-col justify-between rounded-xl bg-gradient-to-br p-3",
        ad.gradient,
      )}
    >
      <div className="text-2xl">{ad.emoji || "🛍️"}</div>
      <div>
        <p className="line-clamp-1 text-sm font-bold">{ad.title || "Ad title"}</p>
        <p className="line-clamp-1 text-xs text-muted-foreground">{ad.subtitle || "Subtitle"}</p>
      </div>
    </div>
  );
}

export function AdsPage() {
  const qc = useQueryClient();
  const toast = useToast();
  const [placement, setPlacement] = useState("home");
  const adsQ = useQuery({ queryKey: ["ads", placement], queryFn: () => api.ads(placement) });

  const [editing, setEditing] = useState<AdForm | null>(null);
  const [previewing, setPreviewing] = useState(false);
  const [deleting, setDeleting] = useState<Ad | null>(null);
  /** Last ad saved from this page, so the preview can outline it. */
  const [justSaved, setJustSaved] = useState<string | null>(null);

  const invalidate = () => qc.invalidateQueries({ queryKey: ["ads"] });
  const onError = (e: unknown) =>
    toast.error(
      e instanceof ApiError ? e.message : "Something went wrong. Are you signed in as admin?",
    );

  const saveMut = useMutation({
    mutationFn: (ad: AdForm) => (ad.id ? api.updateAd(ad.id, ad) : api.createAd(ad)),
    onSuccess: (saved, ad) => {
      toast.success(ad.id ? "Ad updated." : "Ad created.");
      // Prefer the id the server returned: on create there is no client-side id
      // to highlight, and using the form's undefined id would silently disable
      // highlighting for exactly the case where it is most useful.
      const id = (saved as { id?: string } | undefined)?.id ?? ad.id ?? null;
      setJustSaved(id);
      setEditing(null);
      invalidate();
    },
    onError,
  });

  const toggleMut = useMutation({
    mutationFn: (ad: Ad) => api.updateAd(ad.id, { active: !ad.active }),
    onSuccess: invalidate,
    onError,
  });

  const deleteMut = useMutation({
    mutationFn: (ad: Ad) => api.deleteAd(ad.id),
    onSuccess: () => {
      toast.success("Ad removed.");
      setDeleting(null);
      invalidate();
    },
    onError,
  });

  const ads = adsQ.data ?? [];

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
        title="Advertisements"
        description="Promo tiles on the homepage and category pages. Each tile's width is set in eighths of a row."
        actions={
          <div className="flex items-center gap-2">
            <Select
              value={placement}
              onChange={(e) => setPlacement(e.target.value)}
              className="w-36"
            >
              <option value="home">Homepage</option>
              <option value="category">Category</option>
            </Select>
            {/* Half-width by default: a sensible tile size rather than a
                "next free slot", which was never a real constraint. */}
            <Button variant="aurora" onClick={() => setEditing(emptyAd(4))}>
              <Plus /> New ad
            </Button>
          </div>
        }
      />

      <div className="mb-5">
        <PagePreview
          routes={[{ path: "/", label: "Home page" }, { path: "/category/electronics", label: "Category page" }]}
          note="Ads appear in the Featured rail on home and at the top of category pages."
          highlight={justSaved ? [`ad:${justSaved}`] : []}
        />
      </div>

      <QueryState isLoading={adsQ.isLoading} error={adsQ.error}>
        {/*
          A list of the ads that exist, not a fixed grid of eight slots.

          The old version laid out 8 numbered tiles and mapped each to one ad by
          its `column` value. That misread the field: on the storefront (see
          apps/web/components/cms/ad-rail.tsx) `column` is the tile's **width in
          eighths**, not a slot index — a column-8 ad spans the full row and two
          column-4 ads sit side by side. Keying a Map on it therefore dropped any
          ad sharing a width with an earlier one, so creating two half-width
          tiles left one of them invisible and unmanageable from here.
        */}
        {ads.length === 0 ? (
          <Card className="p-8 text-center text-sm text-muted-foreground">
            No advertisements yet. Use <span className="font-medium text-foreground">New ad</span>{" "}
            to create the first one.
          </Card>
        ) : (
          <div className="space-y-2">
            {ads.map((ad) => (
              <Card key={ad.id} className="flex items-center gap-4 p-3">
                <div className="w-40 shrink-0">
                  <AdPreview ad={ad} />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{ad.title}</p>
                  {ad.subtitle && (
                    <p className="truncate text-sm text-muted-foreground">{ad.subtitle}</p>
                  )}
                  {/* Stated as a width, which is what the storefront actually does
                      with it, so the number here matches what an editor sees. */}
                  <p className="mt-1 text-xs text-muted-foreground">
                    Width {ad.column}/8 {ad.column >= 8 ? "(full row)" : null}
                  </p>
                </div>
                <Switch
                  checked={ad.active}
                  onChange={() => toggleMut.mutate(ad)}
                  label="Active"
                />
                <div className="flex gap-0.5">
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8"
                    onClick={() => setEditing(ad)}
                    aria-label={`Edit ${ad.title}`}
                  >
                    <Pencil />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-destructive"
                    onClick={() => setDeleting(ad)}
                    aria-label={`Delete ${ad.title}`}
                  >
                    <Trash2 />
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        )}

        <p className="mt-4 text-xs text-muted-foreground">
          {ads.filter((a) => a.active).length} of {ads.length} active · changes are reflected on the
          storefront on its next fetch of <code className="font-mono">/api/cms/ads</code>.
        </p>
      </QueryState>

      {/* Create / edit modal */}
      <Modal
        open={!!editing}
        onClose={() => setEditing(null)}
        title={editing?.id ? "Edit advertisement" : "New advertisement"}
        description="Promo cards in the homepage grid."
      >
        {editing && (
          <form onSubmit={submit} className="space-y-4">
            <div className="grid grid-cols-[1fr_auto] gap-3">
              <Field label="Title">
                <Input
                  value={editing.title ?? ""}
                  onChange={(e) => setEditing({ ...editing, title: e.target.value })}
                  required
                />
              </Field>
              <Field label="Emoji">
                <Input
                  value={editing.emoji ?? ""}
                  onChange={(e) => setEditing({ ...editing, emoji: e.target.value })}
                  className="w-20 text-center"
                />
              </Field>
            </div>
            <Field label="Subtitle">
              <Input
                value={editing.subtitle ?? ""}
                onChange={(e) => setEditing({ ...editing, subtitle: e.target.value })}
              />
            </Field>
            <Field label="Image">
              <ImageInput
                value={editing.image}
                onChange={(url) => setEditing({ ...editing, image: url })}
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
              <Field label="Width (eighths of a row)">
                <Select
                  value={String(editing.column ?? 1)}
                  onChange={(e) => setEditing({ ...editing, column: Number(e.target.value) })}
                >
                  {Array.from({ length: 8 }, (_, i) => i + 1).map((c) => (
                    <option key={c} value={c}>
                      Slot {c}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>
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

            <div className="flex items-center justify-between rounded-xl border border-border bg-background/40 px-3 py-2">
              <span className="text-sm font-medium">Active on storefront</span>
              <Switch
                checked={editing.active ?? true}
                onChange={(v) => setEditing({ ...editing, active: v })}
              />
            </div>

            <div>
              <p className="mb-1.5 text-xs font-semibold text-muted-foreground">Live preview</p>
              <div className="h-32 w-40">
                <AdPreview ad={editing} />
              </div>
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
              confirmLabel={editing.id ? "Save changes" : "Create ad"}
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
        description="Before vs after — how this ad appears on the storefront."
        className="max-w-4xl"
      >
        {editing && (
          <div className="space-y-5">
            <DiffPreview
              before={editing.id ? ((ads.find((a) => a.id === editing.id) as AdForm) ?? null) : null}
              after={editing}
              fields={AD_FIELDS}
              render={(v) => <AdCard ad={v} />}
            />
            <ConfirmBar
              onCancel={() => setPreviewing(false)}
              onConfirm={() => {
                setPreviewing(false);
                save();
              }}
              confirmLabel={editing.id ? "Save changes" : "Create ad"}
              loading={saveMut.isPending}
            />
          </div>
        )}
      </Modal>

      {/* Delete confirm */}
      <Modal
        open={!!deleting}
        onClose={() => setDeleting(null)}
        title="Delete advertisement?"
        description={deleting?.title}
      >
        <p className="text-sm text-muted-foreground">
          This removes “{deleting?.title}” from the storefront. This can’t be undone.
        </p>
        <ConfirmBar
          destructive
          confirmLabel="Delete ad"
          loading={deleteMut.isPending}
          onCancel={() => setDeleting(null)}
          onConfirm={() => deleting && deleteMut.mutate(deleting)}
        />
      </Modal>
    </div>
  );
}


