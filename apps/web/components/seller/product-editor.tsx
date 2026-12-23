"use client";

import { ImageDown, Palette, Plus, Sparkles, Tag, Trash2, Wand2 } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ImageUpload } from "@/components/ui/image-upload";
import { Select } from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { CATEGORIES } from "@/lib/categories";
import type { Product } from "@/lib/data/catalog";
import { useSellerMe, aiDescribe, aiPrice } from "@/lib/data/use-seller";
import { useAuth } from "@/lib/auth";
import { imagesFor } from "@/lib/data/images";
import {
  type ProductDraft,
  aiDraft,
  draftFromProduct,
  draftStock,
} from "@/lib/data/product-factory";
import {
  applyCategoryTemplate,
  hexForColor,
  templateFor,
} from "@/lib/data/category-attributes";
import {
  createSellerProduct,
  updateSellerProduct,
  useInvalidateSellerProducts,
} from "@/lib/data/use-seller-products";
import { ApiError } from "@/lib/api";
import { apiOrigin } from "@/lib/api-base";

// Must stay in step with `images.remotePatterns` in next.config.mjs — a host
// accepted here but missing there renders as a broken next/image.
const API_HOST = new URL(apiOrigin()).hostname;
const ALLOWED_HOSTS = ["images.unsplash.com", "picsum.photos", "api.dicebear.com", API_HOST];
const input =
  "h-11 w-full rounded-xl border border-input bg-secondary/40 px-3.5 text-sm outline-none transition-colors placeholder:text-muted-foreground/50 hover:border-border focus:border-primary focus:ring-2 focus:ring-primary/25";
const area =
  "w-full rounded-xl border border-input bg-secondary/40 px-3.5 py-2.5 text-sm leading-relaxed outline-none transition-colors placeholder:text-muted-foreground/50 hover:border-border focus:border-primary focus:ring-2 focus:ring-primary/25";

function emptyDraft(): ProductDraft {
  return {
    title: "",
    brand: "",
    categorySlug: CATEGORIES[0]?.slug ?? "electronics",
    subcategory: "",
    emoji: "📦",
    price: 0,
    mrp: 0,
    stock: 0,
    sizes: [],
    images: [],
    description: "",
    highlights: [],
    specifications: [],
    variants: [],
    colors: [],
    showcase: [],
  };
}

function allowedHost(u: string): boolean {
  try {
    return ALLOWED_HOSTS.includes(new URL(u).hostname);
  } catch {
    return false;
  }
}

function Section({
  title,
  hint,
  children,
}: {
  title: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="space-y-3.5">
      <div className="flex items-baseline justify-between gap-3 border-b border-border/60 pb-2">
        <h3 className="text-[0.7rem] font-semibold uppercase tracking-[0.14em] text-primary">
          {title}
        </h3>
        {hint ? <span className="text-xs text-muted-foreground">{hint}</span> : null}
      </div>
      {children}
    </section>
  );
}

/**
 * Slide-over drawer for creating/editing a seller product. `product` undefined =
 * add mode. Persists via the real catalog API (POST/PATCH /api/catalog/products).
 */
export function ProductEditor({
  open,
  onOpenChange,
  product,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  product?: Product;
}) {
  const invalidateProducts = useInvalidateSellerProducts();
  const [saving, setSaving] = useState(false);
  const { isAuthed } = useAuth();
  const seller = useSellerMe(!!isAuthed);
  const access = seller.data && seller.data.status !== "none" ? seller.data.access : null;
  const [draft, setDraft] = useState<ProductDraft>(emptyDraft());
  const [pendingImage, setPendingImage] = useState("");

  useEffect(() => {
    if (open) {
      setDraft(product ? draftFromProduct(product) : emptyDraft());
      setPendingImage("");
    }
  }, [open, product]);

  const set = (patch: Partial<ProductDraft>) => setDraft((d) => ({ ...d, ...patch }));
  const category = CATEGORIES.find((c) => c.slug === draft.categorySlug);
  const hasSizes = draft.sizes.length > 0;
  const totalStock = draftStock(draft);
  const discountPct =
    draft.mrp > 0 && draft.mrp > draft.price
      ? Math.round(((draft.mrp - draft.price) / draft.mrp) * 100)
      : 0;

  const usePresets = () => {
    const imgs = imagesFor(draft.categorySlug, draft.subcategory || "", 0);
    if (imgs.length === 0) {
      toast.error("No presets for this category");
      return;
    }
    set({ images: imgs });
    toast.success(`Added ${imgs.length} preset images`);
  };

  // Pre-fill spec groups + suggested variant axes for the chosen category /
  // subcategory (non-destructive — keeps anything the seller already entered).
  const applyTemplate = () => {
    set(applyCategoryTemplate(draft));
    const sub = draft.subcategory ? ` · ${draft.subcategory}` : "";
    toast.success(`Applied ${category?.name ?? "category"}${sub} template`);
  };

  // Suggested colours for the current category/subcategory (quick-add chips).
  const colorSuggestions = templateFor(draft.categorySlug, draft.subcategory).commonColors;
  const addColor = (name: string, hex?: string) => {
    if (draft.colors.some((c) => c.name.toLowerCase() === name.toLowerCase())) return;
    set({ colors: [...draft.colors, { name, hex: hex ?? hexForColor(name) }] });
  };

  const [aiBusy, setAiBusy] = useState(false);

  // Live AI description via the seller API, with a local deterministic fallback
  // so the editor still works offline (matches the existing alerts pattern).
  const runAiDraft = async () => {
    if (!draft.title.trim()) {
      toast.error("Add a title first so AI has something to work with");
      return;
    }
    if (isAuthed && access && !access.aiCogni) {
      toast.error("An AI Cogni subscription is required for AI tools. Subscribe in the portal.");
      return;
    }
    setAiBusy(true);
    try {
      const out = await aiDescribe({
        title: draft.title,
        brand: draft.brand || undefined,
        category: category?.name,
      });
      const local = aiDraft(draft);
      set({
        description: out.description,
        highlights: draft.highlights.filter((h) => h.trim()).length ? draft.highlights : local.highlights,
      });
      toast.success("AI description generated");
    } catch {
      const local = aiDraft(draft);
      set({
        description: local.description,
        highlights: draft.highlights.filter((h) => h.trim()).length ? draft.highlights : local.highlights,
      });
      toast.success("AI draft generated (offline)");
    } finally {
      setAiBusy(false);
    }
  };

  // AI price suggestion from the seller API.
  const runAiPrice = async () => {
    if (!(draft.price > 0)) {
      toast.error("Enter a price first");
      return;
    }
    if (isAuthed && access && !access.aiCogni) {
      toast.error("An AI Cogni subscription is required for AI tools. Subscribe in the portal.");
      return;
    }
    setAiBusy(true);
    try {
      const out = await aiPrice({
        price: draft.price,
        mrp: draft.mrp || draft.price,
        category: category?.name,
      });
      set({ price: out.recommendedPrice });
      toast.success(`Suggested ₹${out.recommendedPrice.toLocaleString("en-IN")}`, {
        description: out.reasoning,
      });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't reach pricing AI");
    } finally {
      setAiBusy(false);
    }
  };

  const save = async () => {
    if (!draft.title.trim()) {
      toast.error("Title is required");
      return;
    }
    if (!(draft.price > 0)) {
      toast.error("Price must be greater than 0");
      return;
    }
    // Backend enforces this — friendly frontend gate avoids a 402 surprise.
    if (isAuthed && access && !access.businessSeller) {
      toast.error("A Business Seller subscription is required to publish products. Subscribe in the portal.");
      return;
    }
    const cleanImages = draft.images.filter((u) => u.trim());
    const kept = cleanImages.filter(allowedHost);
    if (kept.length !== cleanImages.length) {
      toast.warning("Some images were skipped — only Unsplash, picsum & dicebear URLs are allowed");
    }
    const cleaned: ProductDraft = { ...draft, images: kept };

    setSaving(true);
    try {
      if (product) {
        await updateSellerProduct(product.id, cleaned);
        toast.success("Product updated — live on the storefront");
      } else {
        await createSellerProduct(cleaned);
        toast.success("Product published — live on the storefront");
      }
      invalidateProducts();
      onOpenChange(false);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Couldn't save the product — try again");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full max-w-xl gap-0 overflow-hidden p-0 sm:max-w-2xl">
        <SheetHeader className="shrink-0 border-b border-border bg-background/40 px-6 pb-4 pt-6 pr-12">
          <SheetTitle className="text-xl">{product ? "Edit product" : "Add product"}</SheetTitle>
          <SheetDescription>
            {product ? "Update this listing." : "Create a new listing for your store."} Changes
            publish to your live store.
          </SheetDescription>
        </SheetHeader>

        {/* data-lenis-prevent → native scroll inside the drawer (Lenis ignores it) */}
        <div
          data-lenis-prevent
          className="min-h-0 flex-1 space-y-8 overflow-y-auto overscroll-contain px-6 py-6"
        >
          {/* Basics */}
          <Section title="Basics">
            <input
              className={input}
              placeholder="Product title *"
              value={draft.title}
              onChange={(e) => set({ title: e.target.value })}
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                className={input}
                placeholder="Brand"
                value={draft.brand}
                onChange={(e) => set({ brand: e.target.value })}
              />
              <input
                className={input}
                placeholder="Emoji"
                value={draft.emoji}
                onChange={(e) => set({ emoji: e.target.value })}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Select
                ariaLabel="Category"
                value={draft.categorySlug}
                onChange={(v) => set({ categorySlug: v, subcategory: "" })}
                options={CATEGORIES.map((c) => ({ value: c.slug, label: c.name }))}
              />
              <Select
                ariaLabel="Subcategory"
                placeholder="Subcategory…"
                value={draft.subcategory}
                onChange={(v) => set({ subcategory: v })}
                options={(category?.subcategories ?? []).map((s) => ({ value: s, label: s }))}
              />
            </div>
          </Section>

          {/* Pricing & stock */}
          <Section title="Pricing & stock" hint={discountPct > 0 ? `${discountPct}% off MRP` : undefined}>
            <div className="grid grid-cols-2 gap-3">
              <label className="text-xs text-muted-foreground">
                Price ₹ *
                <input
                  type="number"
                  className={`${input} mt-1`}
                  value={draft.price || ""}
                  onChange={(e) => set({ price: Number(e.target.value) })}
                />
              </label>
              <label className="text-xs text-muted-foreground">
                MRP ₹
                <input
                  type="number"
                  className={`${input} mt-1`}
                  value={draft.mrp || ""}
                  onChange={(e) => set({ mrp: Number(e.target.value) })}
                />
              </label>
            </div>
            <Button type="button" variant="secondary" size="sm" disabled={aiBusy} onClick={runAiPrice}>
              <Tag /> AI suggest price
            </Button>

            {/* Per-size stock toggle */}
            <label className="mt-1 flex cursor-pointer items-center gap-2.5 text-sm">
              <input
                type="checkbox"
                className="size-4 accent-[hsl(var(--primary))]"
                checked={hasSizes}
                onChange={(e) =>
                  set({ sizes: e.target.checked ? [{ label: "", stock: 0 }] : [] })
                }
              />
              <span>This product has sizes (track stock per size)</span>
            </label>

            {hasSizes ? (
              <div className="space-y-2 rounded-xl border border-border bg-card/40 p-3">
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>Size · stock</span>
                  <span>
                    Total stock: <span className="font-semibold text-foreground">{totalStock}</span>
                  </span>
                </div>
                {draft.sizes.map((s, i) => (
                  // biome-ignore lint/suspicious/noArrayIndexKey: positional size rows
                  <div key={i} className="flex gap-2">
                    <input
                      className={input}
                      placeholder="Size (e.g. M, 42, 500ml)"
                      value={s.label}
                      onChange={(e) =>
                        set({
                          sizes: draft.sizes.map((x, j) =>
                            j === i ? { ...x, label: e.target.value } : x,
                          ),
                        })
                      }
                    />
                    <input
                      type="number"
                      className={`${input} w-28 shrink-0`}
                      placeholder="Stock"
                      value={s.stock || ""}
                      onChange={(e) =>
                        set({
                          sizes: draft.sizes.map((x, j) =>
                            j === i ? { ...x, stock: Number(e.target.value) } : x,
                          ),
                        })
                      }
                    />
                    <RemoveBtn onClick={() => set({ sizes: draft.sizes.filter((_, j) => j !== i) })} />
                  </div>
                ))}
                <AddBtn label="Add size" onClick={() => set({ sizes: [...draft.sizes, { label: "", stock: 0 }] })} />
              </div>
            ) : (
              <label className="block text-xs text-muted-foreground">
                Stock
                <input
                  type="number"
                  className={`${input} mt-1`}
                  value={draft.stock || ""}
                  onChange={(e) => set({ stock: Number(e.target.value) })}
                />
              </label>
            )}
          </Section>

          {/* Images */}
          <Section title="Images">
            <div className="flex flex-wrap gap-2">
              {draft.images.map((url, i) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: positional image rows
                <div key={i} className="group relative size-16 overflow-hidden rounded-lg border border-border bg-secondary/40">
                  {/* biome-ignore lint/a11y/useAltText: decorative thumbnail */}
                  {/* biome-ignore lint/nursery/noImgElement: editor preview only (arbitrary URLs) */}
                  <img
                    src={url}
                    alt=""
                    className="size-full object-cover"
                    onError={(e) => {
                      (e.currentTarget as HTMLImageElement).style.opacity = "0.2";
                    }}
                  />
                  <button
                    type="button"
                    aria-label="Remove image"
                    onClick={() => set({ images: draft.images.filter((_, j) => j !== i) })}
                    className="absolute right-0.5 top-0.5 grid size-5 place-items-center rounded bg-background/80 text-destructive opacity-0 transition group-hover:opacity-100"
                  >
                    <Trash2 className="size-3" />
                  </button>
                </div>
              ))}
            </div>
            <ImageUpload
              value={pendingImage}
              onChange={setPendingImage}
              placeholder="Paste an image URL or upload a file"
            />
            <div className="flex gap-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => {
                  const v = pendingImage.trim();
                  if (!v) return;
                  set({ images: [...draft.images, v] });
                  setPendingImage("");
                }}
              >
                <Plus /> Add image
              </Button>
              <Button type="button" variant="secondary" size="sm" onClick={usePresets}>
                <ImageDown /> Presets
              </Button>
            </div>
          </Section>

          {/* Description */}
          <Section title="Description">
            <Button type="button" variant="secondary" size="sm" disabled={aiBusy} onClick={runAiDraft}>
              <Sparkles /> AI draft description & highlights
            </Button>
            <textarea
              rows={4}
              className={area}
              placeholder="Describe the product…"
              value={draft.description}
              onChange={(e) => set({ description: e.target.value })}
            />
          </Section>

          {/* Highlights */}
          <Section title="Highlights">
            {draft.highlights.map((h, i) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: positional list rows
              <div key={i} className="flex gap-2">
                <input
                  className={input}
                  value={h}
                  placeholder={`Highlight ${i + 1}`}
                  onChange={(e) =>
                    set({ highlights: draft.highlights.map((x, j) => (j === i ? e.target.value : x)) })
                  }
                />
                <RemoveBtn onClick={() => set({ highlights: draft.highlights.filter((_, j) => j !== i) })} />
              </div>
            ))}
            <AddBtn label="Add highlight" onClick={() => set({ highlights: [...draft.highlights, ""] })} />
          </Section>

          {/* Specifications */}
          <Section
            title="Specifications"
            hint={`${category?.name ?? "Category"}${draft.subcategory ? ` · ${draft.subcategory}` : ""}`}
          >
            <Button type="button" variant="secondary" size="sm" onClick={applyTemplate}>
              <Wand2 /> Use {category?.name ?? "category"}
              {draft.subcategory ? ` · ${draft.subcategory}` : ""} template
            </Button>
            {draft.specifications.map((g, gi) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: positional group rows
              <div key={gi} className="space-y-2 rounded-xl border border-border bg-card/40 p-3">
                <div className="flex gap-2">
                  <input
                    className={input}
                    placeholder="Group name (e.g. General)"
                    value={g.group}
                    onChange={(e) =>
                      set({
                        specifications: draft.specifications.map((x, j) =>
                          j === gi ? { ...x, group: e.target.value } : x,
                        ),
                      })
                    }
                  />
                  <RemoveBtn
                    onClick={() => set({ specifications: draft.specifications.filter((_, j) => j !== gi) })}
                  />
                </div>
                {g.items.map((it, ii) => (
                  // biome-ignore lint/suspicious/noArrayIndexKey: positional item rows
                  <div key={ii} className="flex gap-2">
                    <input
                      className={input}
                      placeholder="Label"
                      value={it.label}
                      onChange={(e) =>
                        set({
                          specifications: draft.specifications.map((x, j) =>
                            j === gi
                              ? {
                                  ...x,
                                  items: x.items.map((y, k) =>
                                    k === ii ? { ...y, label: e.target.value } : y,
                                  ),
                                }
                              : x,
                          ),
                        })
                      }
                    />
                    <input
                      className={input}
                      placeholder="Value"
                      value={it.value}
                      onChange={(e) =>
                        set({
                          specifications: draft.specifications.map((x, j) =>
                            j === gi
                              ? {
                                  ...x,
                                  items: x.items.map((y, k) =>
                                    k === ii ? { ...y, value: e.target.value } : y,
                                  ),
                                }
                              : x,
                          ),
                        })
                      }
                    />
                    <RemoveBtn
                      onClick={() =>
                        set({
                          specifications: draft.specifications.map((x, j) =>
                            j === gi ? { ...x, items: x.items.filter((_, k) => k !== ii) } : x,
                          ),
                        })
                      }
                    />
                  </div>
                ))}
                <AddBtn
                  label="Add row"
                  onClick={() =>
                    set({
                      specifications: draft.specifications.map((x, j) =>
                        j === gi ? { ...x, items: [...x.items, { label: "", value: "" }] } : x,
                      ),
                    })
                  }
                />
              </div>
            ))}
            <AddBtn
              label="Add spec group"
              onClick={() =>
                set({ specifications: [...draft.specifications, { group: "", items: [{ label: "", value: "" }] }] })
              }
            />
          </Section>

          {/* Variants */}
          <Section title="Variants">
            {draft.variants.map((v, vi) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: positional variant rows
              <div key={vi} className="flex gap-2">
                <input
                  className={input}
                  placeholder="Name (e.g. Color)"
                  value={v.name}
                  onChange={(e) =>
                    set({
                      variants: draft.variants.map((x, j) =>
                        j === vi ? { ...x, name: e.target.value } : x,
                      ),
                    })
                  }
                />
                <input
                  className={input}
                  placeholder="Options, comma-separated"
                  value={v.options.join(", ")}
                  onChange={(e) =>
                    set({
                      variants: draft.variants.map((x, j) =>
                        j === vi
                          ? { ...x, options: e.target.value.split(",").map((o) => o.trim()).filter(Boolean) }
                          : x,
                      ),
                    })
                  }
                />
                <RemoveBtn onClick={() => set({ variants: draft.variants.filter((_, j) => j !== vi) })} />
              </div>
            ))}
            <AddBtn
              label="Add variant"
              onClick={() => set({ variants: [...draft.variants, { name: "", options: [] }] })}
            />
          </Section>

          {/* Colours */}
          <Section
            title="Colours"
            hint={draft.colors.length > 0 ? `${draft.colors.length} colour(s)` : "Optional"}
          >
            {colorSuggestions.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {colorSuggestions.map((c) => {
                  const added = draft.colors.some(
                    (x) => x.name.toLowerCase() === c.name.toLowerCase(),
                  );
                  return (
                    <button
                      key={c.name}
                      type="button"
                      disabled={added}
                      onClick={() => addColor(c.name, c.hex)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-border px-2.5 py-1 text-xs font-medium transition hover:border-primary/50 disabled:opacity-40"
                    >
                      <span
                        className="size-3.5 rounded-full border border-border/60"
                        style={{ backgroundColor: c.hex }}
                      />
                      {c.name}
                    </button>
                  );
                })}
              </div>
            )}

            {draft.colors.map((c, ci) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: positional colour rows
              <div key={ci} className="flex items-center gap-2">
                <input
                  type="color"
                  aria-label="Swatch"
                  className="size-10 shrink-0 cursor-pointer rounded-lg border border-border bg-transparent"
                  value={c.hex}
                  onChange={(e) =>
                    set({
                      colors: draft.colors.map((x, j) =>
                        j === ci ? { ...x, hex: e.target.value } : x,
                      ),
                    })
                  }
                />
                <input
                  className={input}
                  placeholder="Colour name (e.g. Midnight Black)"
                  value={c.name}
                  onChange={(e) =>
                    set({
                      colors: draft.colors.map((x, j) =>
                        j === ci ? { ...x, name: e.target.value } : x,
                      ),
                    })
                  }
                />
                <input
                  className={`${input} hidden sm:block`}
                  placeholder="Image URL (optional)"
                  value={c.image ?? ""}
                  onChange={(e) =>
                    set({
                      colors: draft.colors.map((x, j) =>
                        j === ci ? { ...x, image: e.target.value } : x,
                      ),
                    })
                  }
                />
                <RemoveBtn onClick={() => set({ colors: draft.colors.filter((_, j) => j !== ci) })} />
              </div>
            ))}
            <AddBtn label="Add colour" onClick={() => addColor("New colour", "#8b8b9a")} />
          </Section>

          {/* Showcase */}
          <Section title="Showcase blocks">
            {draft.showcase.map((b, bi) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: positional showcase rows
              <div key={bi} className="space-y-2 rounded-xl border border-border bg-card/40 p-3">
                <div className="flex gap-2">
                  <input
                    className={input}
                    placeholder="Title"
                    value={b.title}
                    onChange={(e) =>
                      set({
                        showcase: draft.showcase.map((x, j) =>
                          j === bi ? { ...x, title: e.target.value } : x,
                        ),
                      })
                    }
                  />
                  <RemoveBtn onClick={() => set({ showcase: draft.showcase.filter((_, j) => j !== bi) })} />
                </div>
                <textarea
                  rows={2}
                  className={area}
                  placeholder="Text"
                  value={b.text}
                  onChange={(e) =>
                    set({
                      showcase: draft.showcase.map((x, j) =>
                        j === bi ? { ...x, text: e.target.value } : x,
                      ),
                    })
                  }
                />
                <input
                  className={input}
                  placeholder="Image URL (optional)"
                  value={b.image ?? ""}
                  onChange={(e) =>
                    set({
                      showcase: draft.showcase.map((x, j) =>
                        j === bi ? { ...x, image: e.target.value } : x,
                      ),
                    })
                  }
                />
              </div>
            ))}
            <AddBtn
              label="Add showcase block"
              onClick={() => set({ showcase: [...draft.showcase, { title: "", text: "" }] })}
            />
          </Section>
        </div>

        <SheetFooter className="shrink-0 flex-row gap-2 border-t border-border bg-background/60 px-6 py-4 backdrop-blur">
          <Button variant="ghost" className="flex-1" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button variant="aurora" className="flex-1" onClick={save} disabled={saving}>
            {saving ? "Saving…" : product ? "Save changes" : "Add product"}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}

function AddBtn({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
    >
      <Plus className="size-4" /> {label}
    </button>
  );
}

function RemoveBtn({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label="Remove"
      onClick={onClick}
      className="grid size-10 shrink-0 place-items-center rounded-lg border border-border text-muted-foreground transition hover:border-destructive/40 hover:text-destructive"
    >
      <Trash2 className="size-4" />
    </button>
  );
}
