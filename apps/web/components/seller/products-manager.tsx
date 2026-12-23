"use client";

import { ProductImage } from "@/components/product/product-image";
import { ProductEditor } from "@/components/seller/product-editor";
import { StockManager } from "@/components/seller/stock-manager";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { CATEGORIES } from "@/lib/categories";
import type { Product } from "@/lib/data/catalog";
import { csvTemplate, parseProductsCsv, productsToCsv } from "@/lib/data/csv";
import { draftFromProduct } from "@/lib/data/product-factory";
import { useSellerMe } from "@/lib/data/use-seller";
import {
  createSellerProduct,
  deleteSellerProduct,
  updateSellerProductStock,
  useInvalidateSellerProducts,
  useSellerProducts,
} from "@/lib/data/use-seller-products";
import { discountPct, formatINR } from "@/lib/utils";
import { Boxes, Download, Loader2, Pencil, Plus, Search, Trash2, Upload } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { toast } from "sonner";

function downloadFile(name: string, content: string) {
  const url = URL.createObjectURL(new Blob([content], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

function statusOf(stock: number): { label: string; v: "destructive" | "warning" | "success" } {
  if (stock === 0) return { label: "Out of stock", v: "destructive" };
  if (stock < 10) return { label: "Low stock", v: "warning" };
  return { label: "Active", v: "success" };
}

const catName = (slug: string) => CATEGORIES.find((c) => c.slug === slug)?.name ?? slug;

export function ProductsManager() {
  const { isAuthed, ready } = useAuth();
  const seller = useSellerMe(ready && !!isAuthed);
  const sellerId = seller.data && seller.data.status !== "none" ? seller.data.id : undefined;
  const productsQuery = useSellerProducts(sellerId);
  const invalidate = useInvalidateSellerProducts();
  const fileRef = useRef<HTMLInputElement>(null);

  const [q, setQ] = useState("");
  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState<Product | undefined>(undefined);
  const [stockOpen, setStockOpen] = useState(false);
  const [importing, setImporting] = useState(false);

  const products = productsQuery.data ?? [];
  const filtered = useMemo(
    () => products.filter((p) => p.title.toLowerCase().includes(q.toLowerCase())),
    [products, q],
  );

  const openAdd = () => {
    setEditing(undefined);
    setEditorOpen(true);
  };
  const openEdit = (p: Product) => {
    setEditing(p);
    setEditorOpen(true);
  };
  const del = async (p: Product) => {
    try {
      await deleteSellerProduct(p.id);
      invalidate();
      toast("Product removed", { description: p.title });
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Couldn't remove the product");
    }
  };

  const exportCsv = () => {
    downloadFile("cognibazaar-products.csv", productsToCsv(products));
    toast.success(`Exported ${products.length} products`);
  };

  // CSV import → one API create per parsed row (sequential keeps ordering and
  // error messages simple; imports are dozens of rows, not thousands).
  const onImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ""; // allow re-importing the same file
    if (!file) return;
    const { products: parsed, errors } = parseProductsCsv(await file.text());
    if (parsed.length === 0) {
      toast.error("No products imported", { description: errors[0] ?? "Check the CSV format" });
      return;
    }
    setImporting(true);
    let created = 0;
    let failed = 0;
    for (const p of parsed) {
      try {
        await createSellerProduct(draftFromProduct(p));
        created++;
      } catch {
        failed++;
      }
    }
    setImporting(false);
    invalidate();
    if (created > 0) {
      toast.success(`Imported ${created} products`, {
        description:
          [failed ? `${failed} failed` : "", errors.length ? `${errors.length} row(s) skipped` : ""]
            .filter(Boolean)
            .join(" · ") || undefined,
      });
    } else {
      toast.error("Import failed", { description: "No products could be created" });
    }
  };

  // Bulk-stock commits go straight to the API, one PATCH per changed product.
  const commitStock = async (changed: Product[]) => {
    let ok = 0;
    for (const p of changed) {
      try {
        await updateSellerProductStock(p);
        ok++;
      } catch {
        /* counted below */
      }
    }
    invalidate();
    if (ok < changed.length) {
      toast.error(`Saved ${ok}/${changed.length} products — retry the rest`);
    } else {
      toast.success(`Saved stock for ${ok} product(s)`);
    }
  };

  // Retailer analytics over the live catalog.
  const inStock = products.filter((p) => p.inStock).length;
  const stats = {
    total: products.length,
    inStockPct: products.length ? Math.round((inStock / products.length) * 100) : 0,
    avgDiscount: products.length
      ? Math.round(products.reduce((s, p) => s + discountPct(p.mrp, p.price), 0) / products.length)
      : 0,
    value: products.reduce((s, p) => s + p.price * p.stock, 0),
  };

  if (!ready || seller.isLoading || (sellerId && productsQuery.isLoading)) {
    return (
      <div className="grid min-h-[40vh] place-items-center">
        <Loader2 className="size-6 animate-spin text-muted-foreground" />
      </div>
    );
  }
  if (!sellerId) {
    return (
      <p className="text-muted-foreground">
        Sign in with your seller account to manage your products.
      </p>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold">Products</h1>
          <p className="mt-1 text-muted-foreground">{products.length} products in your catalog.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileRef}
            type="file"
            accept=".csv,text/csv"
            className="hidden"
            onChange={onImportFile}
          />
          <Button
            variant="secondary"
            onClick={() => downloadFile("cognibazaar-template.csv", csvTemplate())}
          >
            <Download /> Template
          </Button>
          <Button variant="secondary" disabled={importing} onClick={() => fileRef.current?.click()}>
            {importing ? <Loader2 className="animate-spin" /> : <Upload />} Import CSV
          </Button>
          <Button variant="secondary" onClick={exportCsv}>
            <Download /> Export CSV
          </Button>
          <Button variant="secondary" onClick={() => setStockOpen(true)}>
            <Boxes /> Bulk stock
          </Button>
          <Button variant="aurora" onClick={openAdd}>
            <Plus /> Add product
          </Button>
        </div>
      </div>

      {/* Retailer analytics */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: "Catalog size", value: String(stats.total) },
          { label: "In stock", value: `${stats.inStockPct}%` },
          { label: "Avg discount", value: `${stats.avgDiscount}%` },
          { label: "Inventory value", value: formatINR(stats.value) },
        ].map((s) => (
          <div key={s.label} className="rounded-2xl border border-border bg-card/40 p-4">
            <p className="text-2xl font-bold">{s.value}</p>
            <p className="text-xs text-muted-foreground">{s.label}</p>
          </div>
        ))}
      </div>

      <div className="relative max-w-sm">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <input
          placeholder="Search products…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          className="h-10 w-full rounded-lg border border-input bg-secondary/50 pl-9 pr-3 text-sm outline-none focus:border-primary"
        />
      </div>

      {/* min-w is what makes the wrapper's overflow-x-auto do anything. With
          `w-full` alone the table obeyed the phone's width instead of
          overflowing, so all seven columns compressed and every cell wrapped
          down the screen — a product id broke across seven lines. Below the
          floor it now scrolls sideways, which is how a wide data table is meant
          to behave on a narrow screen. */}
      <div className="overflow-x-auto rounded-2xl border border-border bg-card/40">
        {/* The cells do not wrap, so each column takes the width its content
            needs and the wrapper scrolls. Left wrappable inside the min-width,
            seven columns still divided into ~77px of usable space each and
            "Electronics" broke across four lines. */}
        <table className="w-full min-w-[52rem] text-sm [&_td]:whitespace-nowrap [&_th]:whitespace-nowrap">
          <thead className="text-left text-muted-foreground">
            <tr className="border-b border-border">
              <th className="px-5 py-3 font-medium">Product</th>
              <th className="px-5 py-3 font-medium">Category</th>
              <th className="px-5 py-3 font-medium">Price</th>
              <th className="px-5 py-3 font-medium">Discount</th>
              <th className="px-5 py-3 font-medium">Stock</th>
              <th className="px-5 py-3 font-medium">Status</th>
              <th className="px-5 py-3 font-medium text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((p) => {
              const st = statusOf(p.stock);
              const d = discountPct(p.mrp, p.price);
              return (
                <tr key={p.id} className="border-b border-border last:border-0">
                  <td className="px-5 py-3">
                    <div className="flex items-center gap-3">
                      <span className="relative size-9 shrink-0 overflow-hidden rounded-lg bg-secondary">
                        <ProductImage
                          src={p.images?.[0]}
                          alt={p.title}
                          emoji={p.emoji}
                          gradient={p.gradient}
                          emojiClass="text-lg"
                          sizes="36px"
                        />
                      </span>
                      <span className="font-medium">{p.title}</span>
                    </div>
                  </td>
                  <td className="px-5 py-3 text-muted-foreground">{catName(p.categorySlug)}</td>
                  <td className="px-5 py-3 font-semibold">{formatINR(p.price)}</td>
                  <td className="px-5 py-3 text-muted-foreground">{d > 0 ? `${d}%` : "—"}</td>
                  <td className="px-5 py-3">{p.stock}</td>
                  <td className="px-5 py-3">
                    <Badge variant={st.v}>{st.label}</Badge>
                  </td>
                  <td className="px-5 py-3">
                    <div className="flex justify-end gap-1">
                      <button
                        type="button"
                        aria-label="Edit"
                        onClick={() => openEdit(p)}
                        className="grid size-8 place-items-center rounded-lg hover:bg-secondary"
                      >
                        <Pencil className="size-4" />
                      </button>
                      <button
                        type="button"
                        aria-label="Delete"
                        onClick={() => del(p)}
                        className="grid size-8 place-items-center rounded-lg hover:bg-secondary hover:text-destructive"
                      >
                        <Trash2 className="size-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={7} className="px-5 py-10 text-center text-muted-foreground">
                  {q ? "No products match your search." : "No products yet — add your first one."}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <ProductEditor open={editorOpen} onOpenChange={setEditorOpen} product={editing} />
      <StockManager
        open={stockOpen}
        onOpenChange={setStockOpen}
        products={products}
        onCommit={commitStock}
      />
    </div>
  );
}
