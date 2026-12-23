import { PageHeader, QueryState } from "@/components/page";
import { CategoryTile } from "@/components/preview/storefront-cards";
import { type FieldDef, DiffPreview } from "@/components/ui/diff-preview";
import { ImageInput } from "@/components/ui/image-input";
import { ConfirmBar, Modal } from "@/components/ui/modal";
import { Badge, Button, Card, Field, Input, Switch } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { ApiError, api } from "@/lib/api";
import type { Category } from "@/lib/types";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Eye, Pencil, Plus, Trash2 } from "lucide-react";
import { type FormEvent, useState } from "react";
import { PagePreview } from "@/components/preview/page-preview";

type CategoryForm = {
  id?: string;
  slug: string;
  name: string;
  emoji: string;
  imageUrl: string;
  commissionPct: number;
  commissionEnabled: boolean;
};
const emptyCategory = (): CategoryForm => ({
  slug: "",
  name: "",
  emoji: "🏷️",
  imageUrl: "",
  commissionPct: 10,
  commissionEnabled: false,
});

const CATEGORY_FIELDS: FieldDef<CategoryForm>[] = [
  { key: "name", label: "Name" },
  { key: "slug", label: "Slug" },
  { key: "emoji", label: "Emoji" },
  { key: "imageUrl", label: "Image" },
  { key: "commissionPct", label: "Commission %" },
  { key: "commissionEnabled", label: "Commission enabled" },
];

export function CategoriesPage() {
  const qc = useQueryClient();
  const toast = useToast();
  const categoriesQ = useQuery({ queryKey: ["categories"], queryFn: api.categories });
  const categories = (categoriesQ.data ?? []) as Category[];
  const max = Math.max(1, ...categories.map((c) => c._count?.products ?? 0));

  const [editing, setEditing] = useState<CategoryForm | null>(null);
  const [previewing, setPreviewing] = useState(false);
  const [deleting, setDeleting] = useState<Category | null>(null);

  const invalidate = () => qc.invalidateQueries({ queryKey: ["categories"] });
  const onError = (e: unknown) =>
    toast.error(
      e instanceof ApiError ? e.message : "Something went wrong. Are you signed in as admin?",
    );

  const saveMut = useMutation({
    mutationFn: (f: CategoryForm) =>
      f.id
        ? api.updateCategory(f.slug, {
            name: f.name,
            emoji: f.emoji,
            imageUrl: f.imageUrl || null,
            commissionPct: f.commissionPct,
            commissionEnabled: f.commissionEnabled,
          })
        : api.createCategory({
            slug: f.slug,
            name: f.name,
            emoji: f.emoji || undefined,
            imageUrl: f.imageUrl || null,
            commissionPct: f.commissionPct,
            commissionEnabled: f.commissionEnabled,
          }),
    onSuccess: (_d, f) => {
      toast.success(f.id ? "Category updated." : "Category created.");
      setEditing(null);
      invalidate();
    },
    onError,
  });

  const deleteMut = useMutation({
    mutationFn: (c: Category) => api.deleteCategory(c.slug),
    onSuccess: () => {
      toast.success("Category removed.");
      setDeleting(null);
      invalidate();
    },
    onError,
  });

  function save() {
    if (!editing) return;
    saveMut.mutate(editing);
  }
  function submit(e: FormEvent) {
    e.preventDefault();
    save();
  }

  return (
    <div>
      <PageHeader
        title="Categories"
        description="The marketplace taxonomy and how the catalog is distributed across it."
        actions={
          <Button variant="aurora" onClick={() => setEditing(emptyCategory())}>
            <Plus /> New category
          </Button>
        }
      />

      <div className="mb-5">
        <PagePreview
          routes={[{ path: "/categories", label: "All categories" }, { path: "/category/electronics", label: "Electronics" }]}
          note="Category artwork and names appear in navigation and on these pages."
        />
      </div>

      <QueryState isLoading={categoriesQ.isLoading} error={categoriesQ.error}>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {categories.map((c) => {
            const count = c._count?.products ?? 0;
            return (
              <Card key={c.id} className="group p-5">
                <div className="flex items-center gap-3">
                  <span className="grid size-12 shrink-0 place-items-center overflow-hidden rounded-2xl bg-secondary text-2xl">
                    {c.imageUrl ? (
                      // biome-ignore lint/a11y/useAltText: decorative category thumbnail
                      <img src={c.imageUrl} alt="" className="size-full object-cover" />
                    ) : (
                      c.emoji
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <h2 className="font-display font-bold">{c.name}</h2>
                    <p className="font-mono text-xs text-muted-foreground">/{c.slug}</p>
                    {c.commissionEnabled && (
                      <Badge tone="accent" className="mt-1">
                        {c.commissionPct ?? 0}% commission
                      </Badge>
                    )}
                  </div>
                  <div className="flex items-center gap-1 opacity-0 transition-opacity group-hover:opacity-100">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      onClick={() =>
                        setEditing({
                          id: c.id,
                          slug: c.slug,
                          name: c.name,
                          emoji: c.emoji,
                          imageUrl: c.imageUrl ?? "",
                          commissionPct: c.commissionPct ?? 10,
                          commissionEnabled: c.commissionEnabled ?? false,
                        })
                      }
                      aria-label="Edit"
                    >
                      <Pencil />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-destructive"
                      onClick={() => setDeleting(c)}
                      aria-label="Delete"
                    >
                      <Trash2 />
                    </Button>
                  </div>
                  <span className="font-display text-2xl font-bold">{count}</span>
                </div>
                <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-secondary">
                  <div
                    className="h-full rounded-full bg-aurora"
                    style={{ width: `${(count / max) * 100}%` }}
                  />
                </div>
                <p className="mt-1.5 text-xs text-muted-foreground">{count} products</p>
              </Card>
            );
          })}
        </div>
      </QueryState>

      {/* Create / edit modal */}
      <Modal
        open={!!editing}
        onClose={() => setEditing(null)}
        title={editing?.id ? "Edit category" : "New category"}
        description="Top-level marketplace taxonomy."
      >
        {editing && (
          <form onSubmit={submit} className="space-y-4">
            <div className="grid grid-cols-[1fr_auto] gap-3">
              <Field label="Name">
                <Input
                  value={editing.name}
                  onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                  required
                />
              </Field>
              <Field label="Emoji">
                <Input
                  value={editing.emoji}
                  onChange={(e) => setEditing({ ...editing, emoji: e.target.value })}
                  className="w-20 text-center"
                />
              </Field>
            </div>
            <Field
              label="Slug"
              hint={editing.id ? "Slug can't be changed after creation." : "lower-kebab-case URL key"}
            >
              <Input
                value={editing.slug}
                onChange={(e) =>
                  setEditing({
                    ...editing,
                    slug: e.target.value.replace(/\s+/g, "-").toLowerCase(),
                  })
                }
                placeholder="electronics"
                required
                disabled={!!editing.id}
              />
            </Field>

            <Field label="Category image" hint="Real image shown on the storefront (falls back to emoji)">
              <ImageInput
                value={editing.imageUrl}
                onChange={(url) => setEditing({ ...editing, imageUrl: url })}
              />
            </Field>

            <div className="flex items-center justify-between rounded-xl border border-border bg-background/40 px-3 py-2">
              <div>
                <p className="text-sm font-medium">Per-category commission</p>
                <p className="text-xs text-muted-foreground">
                  Charge this category's own rate on every sale.
                </p>
              </div>
              <Switch
                checked={editing.commissionEnabled}
                onChange={(v) => setEditing({ ...editing, commissionEnabled: v })}
              />
            </div>
            {editing.commissionEnabled && (
              <Field label="Commission %" hint="Platform's cut of each sale in this category">
                <Input
                  type="number"
                  value={String(editing.commissionPct)}
                  onChange={(e) =>
                    setEditing({ ...editing, commissionPct: Number(e.target.value) || 0 })
                  }
                />
              </Field>
            )}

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
              confirmLabel={editing.id ? "Save changes" : "Create category"}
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
        description="Before vs after — how this category tile appears on the storefront."
        className="max-w-4xl"
      >
        {editing && (
          <div className="space-y-5">
            <DiffPreview
              before={
                editing.id ? ((categories.find((c) => c.slug === editing.slug) as CategoryForm) ?? null) : null
              }
              after={editing}
              fields={CATEGORY_FIELDS}
              render={(v) => <CategoryTile category={v} />}
            />
            <ConfirmBar
              onCancel={() => setPreviewing(false)}
              onConfirm={() => {
                setPreviewing(false);
                save();
              }}
              confirmLabel={editing.id ? "Save changes" : "Create category"}
              loading={saveMut.isPending}
            />
          </div>
        )}
      </Modal>

      {/* Delete confirm */}
      <Modal
        open={!!deleting}
        onClose={() => setDeleting(null)}
        title="Delete category?"
        description={deleting?.name}
      >
        <p className="text-sm text-muted-foreground">
          Removing a category may orphan its products. This can't be undone.
        </p>
        <ConfirmBar
          destructive
          confirmLabel="Delete category"
          loading={deleteMut.isPending}
          onCancel={() => setDeleting(null)}
          onConfirm={() => deleting && deleteMut.mutate(deleting)}
        />
      </Modal>
    </div>
  );
}
