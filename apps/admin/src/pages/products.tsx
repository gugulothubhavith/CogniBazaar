import { PageHeader, QueryState } from "@/components/page";
import { ProductThumb } from "@/components/product-thumb";
import { ProductPreviewCard } from "@/components/preview/storefront-cards";
import { type FieldDef, DiffPreview } from "@/components/ui/diff-preview";
import { ConfirmBar, Modal } from "@/components/ui/modal";
import {
  Badge,
  Button,
  Card,
  Field,
  Input,
  Select,
  StatePanel,
  Textarea,
} from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { ApiError, api } from "@/lib/api";
import { formatINR } from "@/lib/cn";
import type { Category, Product } from "@/lib/types";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Eye, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { type FormEvent, useState } from "react";
import { PagePreview } from "@/components/preview/page-preview";

const PRODUCT_FIELDS: FieldDef<ProductForm>[] = [
  { key: "title", label: "Title" },
  { key: "brand", label: "Brand" },
  { key: "subcategory", label: "Subcategory" },
  { key: "categorySlug", label: "Category" },
  { key: "emoji", label: "Emoji" },
  { key: "price", label: "Price", format: (v) => formatINR(Number(v) || 0) },
  { key: "mrp", label: "MRP", format: (v) => formatINR(Number(v) || 0) },
  { key: "stock", label: "Stock" },
  { key: "description", label: "Description" },
  { key: "highlights", label: "Highlights" },
];

const SORTS = [
  { value: "popular", label: "Most popular" },
  { value: "newest", label: "Newest" },
  { value: "price-asc", label: "Price ↑" },
  { value: "price-desc", label: "Price ↓" },
  { value: "rating", label: "Top rated" },
];

type ProductForm = {
  id?: string;
  title: string;
  brand: string;
  categorySlug: string;
  subcategory: string;
  emoji: string;
  price: number;
  mrp: number;
  stock: number;
  description: string;
  highlights: string; // comma-separated in the form
};

const emptyProduct = (categorySlug = ""): ProductForm => ({
  title: "",
  brand: "",
  categorySlug,
  subcategory: "",
  emoji: "📦",
  price: 0,
  mrp: 0,
  stock: 0,
  description: "",
  highlights: "",
});

const toForm = (p: Product): ProductForm => ({
  id: p.id,
  title: p.title,
  brand: p.brand,
  categorySlug: p.categorySlug,
  subcategory: p.subcategory,
  emoji: p.emoji,
  price: p.price,
  mrp: p.mrp,
  stock: p.stock,
  description: "",
  highlights: "",
});

export function ProductsPage() {
  const qc = useQueryClient();
  const toast = useToast();
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("");
  const [sort, setSort] = useState("popular");
  const [page, setPage] = useState(1);

  const [editing, setEditing] = useState<ProductForm | null>(null);
  const [previewing, setPreviewing] = useState(false);
  const [deleting, setDeleting] = useState<Product | null>(null);

  const categoriesQ = useQuery({ queryKey: ["categories"], queryFn: api.categories });

  const qs = new URLSearchParams();
  if (q) qs.set("q", q);
  if (category) qs.set("category", category);
  if (sort) qs.set("sort", sort);
  qs.set("page", String(page));
  qs.set("limit", "24");

  const productsQ = useQuery({
    queryKey: ["products", qs.toString()],
    queryFn: () => api.products(qs.toString()),
    placeholderData: keepPreviousData,
  });

  const invalidate = () => qc.invalidateQueries({ queryKey: ["products"] });
  const onError = (e: unknown) =>
    toast.error(
      e instanceof ApiError ? e.message : "Something went wrong. Are you signed in as admin?",
    );

  const saveMut = useMutation({
    mutationFn: (f: ProductForm) => {
      const highlights = f.highlights
        .split(",")
        .map((h) => h.trim())
        .filter(Boolean);
      const body = {
        title: f.title,
        brand: f.brand,
        categorySlug: f.categorySlug,
        subcategory: f.subcategory,
        emoji: f.emoji || undefined,
        price: f.price,
        mrp: f.mrp,
        stock: f.stock,
        description: f.description || undefined,
        highlights: highlights.length ? highlights : undefined,
      };
      return f.id ? api.updateProduct(f.id, body) : api.createProduct(body);
    },
    onSuccess: (_d, f) => {
      toast.success(f.id ? "Product updated." : "Product created.");
      setEditing(null);
      invalidate();
    },
    onError,
  });

  const deleteMut = useMutation({
    mutationFn: (p: Product) => api.deleteProduct(p.id),
    onSuccess: () => {
      toast.success("Product removed.");
      setDeleting(null);
      invalidate();
    },
    onError,
  });

  const categories = (categoriesQ.data ?? []) as Category[];
  const data = productsQ.data;
  const items = data?.items ?? [];
  const totalPages = data ? Math.max(1, Math.ceil(data.total / data.limit)) : 1;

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
        title="Products"
        description="The full marketplace catalog, served live from the API. Search, filter and inspect inventory."
        actions={
          <Button variant="aurora" onClick={() => setEditing(emptyProduct(category))}>
            <Plus /> New product
          </Button>
        }
      />

      <div className="mb-5">
        <PagePreview
          routes={[{ path: "/", label: "Home page" }, { path: "/category/electronics", label: "Electronics" }, { path: "/deals", label: "Deals" }]}
          note="Catalogue edits show on product cards and listings."
        />
      </div>

      <Card className="mb-4 flex flex-wrap items-center gap-3 p-3">
        <div className="relative min-w-52 flex-1">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
            placeholder="Search products…"
            className="pl-9"
          />
        </div>
        <Select
          value={category}
          onChange={(e) => {
            setCategory(e.target.value);
            setPage(1);
          }}
          className="w-44"
        >
          <option value="">All categories</option>
          {categories.map((c) => (
            <option key={c.slug} value={c.slug}>
              {c.emoji} {c.name}
            </option>
          ))}
        </Select>
        <Select value={sort} onChange={(e) => setSort(e.target.value)} className="w-40">
          {SORTS.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </Select>
      </Card>

      <QueryState isLoading={productsQ.isLoading} error={productsQ.error}>
        {items.length === 0 ? (
          <StatePanel title="No products match" icon={<Search />}>
            Try clearing the search or filters.
          </StatePanel>
        ) : (
          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] text-sm">
                <thead className="border-b border-border text-left text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3 font-medium">Product</th>
                    <th className="px-4 py-3 font-medium">Category</th>
                    <th className="px-4 py-3 font-medium">Seller</th>
                    <th className="px-4 py-3 text-right font-medium">Price</th>
                    <th className="px-4 py-3 text-right font-medium">Rating</th>
                    <th className="px-4 py-3 text-right font-medium">Stock</th>
                    <th className="px-4 py-3 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((p) => (
                    <tr
                      key={p.id}
                      className="border-b border-border last:border-0 hover:bg-secondary/40"
                    >
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <ProductThumb src={p.images?.[0]} alt={p.title} emoji={p.emoji} />
                          <div className="min-w-0">
                            <p className="truncate font-medium">{p.title}</p>
                            <p className="truncate text-xs text-muted-foreground">
                              {p.brand} · {p.subcategory}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 capitalize text-muted-foreground">
                        {p.categorySlug.replace(/-/g, " ")}
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">{p.sellerName ?? "—"}</td>
                      <td className="px-4 py-3 text-right">
                        <div className="font-semibold">{formatINR(p.price)}</div>
                        {p.discountPct > 0 && (
                          <div className="text-xs text-success">{p.discountPct}% off</div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {p.rating.toFixed(1)} <span className="text-warning">★</span>
                        <div className="text-xs text-muted-foreground">
                          {p.ratingCount.toLocaleString("en-IN")}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right">
                        {p.inStock ? (
                          <Badge tone={p.stock < 20 ? "warning" : "success"}>{p.stock} left</Badge>
                        ) : (
                          <Badge tone="destructive">Out</Badge>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex justify-end gap-0.5">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            onClick={() => setEditing(toForm(p))}
                            aria-label="Edit"
                          >
                            <Pencil />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-destructive"
                            onClick={() => setDeleting(p)}
                            aria-label="Delete"
                          >
                            <Trash2 />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex items-center justify-between border-t border-border px-4 py-3 text-sm">
              <span className="text-muted-foreground">
                {data?.total ?? 0} products · page {page} / {totalPages}
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="rounded-lg border border-border px-3 py-1.5 disabled:opacity-40 hover:bg-secondary"
                >
                  Prev
                </button>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  className="rounded-lg border border-border px-3 py-1.5 disabled:opacity-40 hover:bg-secondary"
                >
                  Next
                </button>
              </div>
            </div>
          </Card>
        )}
      </QueryState>

      {/* Create / edit modal */}
      <Modal
        open={!!editing}
        onClose={() => setEditing(null)}
        title={editing?.id ? "Edit product" : "New product"}
        description="Catalog entries are served live to the storefront."
      >
        {editing && (
          <form onSubmit={submit} className="space-y-4">
            <div className="grid grid-cols-[1fr_auto] gap-3">
              <Field label="Title">
                <Input
                  value={editing.title}
                  onChange={(e) => setEditing({ ...editing, title: e.target.value })}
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
            <div className="grid grid-cols-2 gap-3">
              <Field label="Brand">
                <Input
                  value={editing.brand}
                  onChange={(e) => setEditing({ ...editing, brand: e.target.value })}
                  required
                />
              </Field>
              <Field label="Subcategory">
                <Input
                  value={editing.subcategory}
                  onChange={(e) => setEditing({ ...editing, subcategory: e.target.value })}
                  required
                />
              </Field>
            </div>
            <Field label="Category">
              <Select
                value={editing.categorySlug}
                onChange={(e) => setEditing({ ...editing, categorySlug: e.target.value })}
                required
              >
                <option value="" disabled>
                  Select a category…
                </option>
                {categories.map((c) => (
                  <option key={c.slug} value={c.slug}>
                    {c.emoji} {c.name}
                  </option>
                ))}
              </Select>
            </Field>
            <div className="grid grid-cols-3 gap-3">
              <Field label="Price">
                <Input
                  type="number"
                  min={0}
                  value={String(editing.price)}
                  onChange={(e) => setEditing({ ...editing, price: Number(e.target.value) || 0 })}
                  required
                />
              </Field>
              <Field label="MRP">
                <Input
                  type="number"
                  min={0}
                  value={String(editing.mrp)}
                  onChange={(e) => setEditing({ ...editing, mrp: Number(e.target.value) || 0 })}
                  required
                />
              </Field>
              <Field label="Stock">
                <Input
                  type="number"
                  min={0}
                  value={String(editing.stock)}
                  onChange={(e) => setEditing({ ...editing, stock: Number(e.target.value) || 0 })}
                />
              </Field>
            </div>
            <Field label="Description">
              <Textarea
                value={editing.description}
                onChange={(e) => setEditing({ ...editing, description: e.target.value })}
                placeholder="Optional product description"
              />
            </Field>
            <Field label="Highlights" hint="Comma-separated, e.g. Waterproof, 2yr warranty">
              <Input
                value={editing.highlights}
                onChange={(e) => setEditing({ ...editing, highlights: e.target.value })}
                placeholder="Feature one, Feature two"
              />
            </Field>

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
              confirmLabel={editing.id ? "Save changes" : "Create product"}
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
        description="Before vs after — how this product card appears on the storefront."
        className="max-w-4xl"
      >
        {editing && (
          <div className="space-y-5">
            <DiffPreview
              before={
                editing.id
                  ? (() => {
                      const orig = items.find((p) => p.id === editing.id);
                      return orig ? toForm(orig) : null;
                    })()
                  : null
              }
              after={editing}
              fields={PRODUCT_FIELDS}
              render={(v) => <ProductPreviewCard product={v} />}
            />
            <ConfirmBar
              onCancel={() => setPreviewing(false)}
              onConfirm={() => {
                setPreviewing(false);
                save();
              }}
              confirmLabel={editing.id ? "Save changes" : "Create product"}
              loading={saveMut.isPending}
            />
          </div>
        )}
      </Modal>

      {/* Delete confirm */}
      <Modal
        open={!!deleting}
        onClose={() => setDeleting(null)}
        title="Delete product?"
        description={deleting?.title}
      >
        <p className="text-sm text-muted-foreground">
          This removes the product from the catalog. This can't be undone.
        </p>
        <ConfirmBar
          destructive
          confirmLabel="Delete product"
          loading={deleteMut.isPending}
          onCancel={() => setDeleting(null)}
          onConfirm={() => deleting && deleteMut.mutate(deleting)}
        />
      </Modal>
    </div>
  );
}
