"use client";

import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import type { Product } from "@/lib/data/catalog";
import { applyStockUpdates, parseStockCsv, stockTemplate } from "@/lib/data/stock-csv";
import { Download, Loader2, Save, Search, Upload } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

function downloadFile(name: string, content: string) {
  const url = URL.createObjectURL(new Blob([content], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

type Row = { key: string; productId: string; title: string; size?: string; stock: number };

function buildRows(products: Product[]): Row[] {
  const rows: Row[] = [];
  for (const p of products) {
    if (p.sizes && p.sizes.length > 0) {
      for (const s of p.sizes) {
        rows.push({
          key: `${p.id}::${s.label}`,
          productId: p.id,
          title: p.title,
          size: s.label,
          stock: s.stock,
        });
      }
    } else {
      rows.push({ key: p.id, productId: p.id, title: p.title, stock: p.stock });
    }
  }
  return rows;
}

const cell =
  "h-9 w-24 rounded-lg border border-input bg-secondary/40 px-2.5 text-sm tabular-nums outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-primary/25";

/**
 * Bulk stock entry for sellers: a pre-filled CSV round-trip for large updates
 * plus an inline editable grid (with paste-from-Excel fill-down) for quick edits.
 * Stock-only — never touches other product fields. Changes are committed via
 * `onCommit` (one API PATCH per changed product).
 */
export function StockManager({
  open,
  onOpenChange,
  products,
  onCommit,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  products: Product[];
  onCommit: (changed: Product[]) => Promise<void>;
}) {
  const [saving, setSaving] = useState(false);
  const [rows, setRows] = useState<Row[]>([]);
  const [query, setQuery] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setRows(buildRows(products));
      setQuery("");
    }
  }, [open, products]);

  const productById = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter(
      (r) => r.title.toLowerCase().includes(q) || (r.size ?? "").toLowerCase().includes(q),
    );
  }, [rows, query]);

  const setRowStock = (key: string, value: number) =>
    setRows((rs) => rs.map((r) => (r.key === key ? { ...r, stock: value } : r)));

  // Paste a column of numbers from Excel/Sheets → fill down from this row.
  const onPasteAt = (e: React.ClipboardEvent, key: string) => {
    const nums = e.clipboardData
      .getData("text")
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter((s) => s.length > 0);
    if (nums.length <= 1) return; // single value → normal paste
    e.preventDefault();
    const start = filtered.findIndex((r) => r.key === key);
    if (start < 0) return;
    const patch = new Map<string, number>();
    for (let k = 0; k < nums.length && start + k < filtered.length; k++) {
      const v = Number(nums[k]);
      if (Number.isFinite(v)) patch.set(filtered[start + k].key, Math.max(0, Math.floor(v)));
    }
    setRows((rs) =>
      rs.map((r) => (patch.has(r.key) ? { ...r, stock: patch.get(r.key) as number } : r)),
    );
    toast.success(`Pasted ${patch.size} value(s)`);
  };

  const onImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ""; // allow re-importing the same file
    if (!file) return;
    const { updates, errors } = parseStockCsv(await file.text());
    if (updates.length === 0) {
      toast.error("No stock updated", { description: errors[0] ?? "Check the CSV format" });
      return;
    }
    const { updated, unmatched } = applyStockUpdates(products, updates);
    // Keep the open grid in sync with what we're committing.
    setRows((rs) =>
      rs.map((r) => {
        const up = updated.find((u) => u.id === r.productId);
        if (!up) return r;
        if (r.size) {
          const s = up.sizes?.find((x) => x.label === r.size);
          return s ? { ...r, stock: s.stock } : r;
        }
        return { ...r, stock: up.stock };
      }),
    );
    const skipped = [
      unmatched ? `${unmatched} unknown id(s) skipped` : "",
      errors.length ? `${errors.length} bad row(s) skipped` : "",
    ]
      .filter(Boolean)
      .join(" · ");
    if (skipped) toast.warning(skipped);
    setSaving(true);
    try {
      await onCommit(updated);
    } finally {
      setSaving(false);
    }
  };

  const saveGrid = async () => {
    const groups = new Map<string, Row[]>();
    for (const r of rows) {
      const g = groups.get(r.productId) ?? [];
      g.push(r);
      groups.set(r.productId, g);
    }
    const changed: Product[] = [];
    for (const [pid, grp] of groups) {
      const p = productById.get(pid);
      if (!p) continue;
      if (p.sizes && p.sizes.length > 0) {
        const seedSizes = p.sizes;
        const edited = new Map(
          grp
            .filter((r) => r.size)
            .map((r) => [r.size as string, Math.max(0, Math.floor(r.stock || 0))]),
        );
        const sizes = seedSizes.map((s) => ({ ...s, stock: edited.get(s.label) ?? s.stock }));
        if (sizes.every((s, i) => s.stock === seedSizes[i].stock)) continue;
        const total = sizes.reduce((n, s) => n + s.stock, 0);
        changed.push({ ...p, sizes, stock: total, inStock: total > 0 });
      } else {
        const v = Math.max(0, Math.floor(grp[0].stock || 0));
        if (v === p.stock) continue;
        changed.push({ ...p, stock: v, inStock: v > 0 });
      }
    }
    if (changed.length === 0) {
      toast("No changes to save");
      return;
    }
    setSaving(true);
    try {
      await onCommit(changed);
      onOpenChange(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full max-w-xl gap-0 overflow-hidden p-0 sm:max-w-2xl">
        <SheetHeader className="shrink-0 border-b border-border bg-background/40 px-6 pb-4 pt-6 pr-12">
          <SheetTitle className="text-xl">Bulk stock</SheetTitle>
          <SheetDescription>
            Update stock for many products at once. Download the pre-filled sheet, edit it in Excel
            and re-upload, or edit inline below. Products with sizes show one row per size.
          </SheetDescription>
        </SheetHeader>

        <div className="min-h-0 flex-1 overflow-hidden px-6 py-5">
          {/* CSV round-trip */}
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
              size="sm"
              onClick={() => downloadFile("cognibazaar-stock.csv", stockTemplate(products))}
            >
              <Download /> Download sheet
            </Button>
            <Button variant="secondary" size="sm" onClick={() => fileRef.current?.click()}>
              <Upload /> Upload sheet
            </Button>
          </div>

          {/* Inline grid */}
          <div className="relative mt-4 max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              placeholder="Filter products…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="h-9 w-full rounded-lg border border-input bg-secondary/40 pl-9 pr-3 text-sm outline-none focus:border-primary"
            />
          </div>

          <p className="mt-3 text-xs text-muted-foreground">
            Tip: paste a column of numbers from Excel into a stock cell to fill down.
          </p>

          {/* overflow-x-auto alongside the vertical scroll, so a long product
              name pushes the table sideways rather than compressing the name
              column into a two-character ribbon on a phone. */}
          <div
            data-lenis-prevent
            className="mt-2 max-h-[calc(100dvh-22rem)] overflow-auto overscroll-contain rounded-xl border border-border"
          >
            <table className="w-full min-w-[26rem] text-sm [&_th]:whitespace-nowrap">
              <thead className="sticky top-0 z-10 bg-card/95 backdrop-blur">
                <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <th className="px-3 py-2 font-semibold">Product</th>
                  <th className="px-3 py-2 font-semibold">Size</th>
                  <th className="px-3 py-2 text-right font-semibold">Stock</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((r) => (
                  <tr key={r.key} className="border-b border-border/60 last:border-0">
                    <td className="px-3 py-1.5">{r.title}</td>
                    <td className="px-3 py-1.5 text-muted-foreground">{r.size ?? "—"}</td>
                    <td className="px-3 py-1.5 text-right">
                      <input
                        type="number"
                        min={0}
                        className={cell}
                        value={r.stock || ""}
                        onChange={(e) => setRowStock(r.key, Number(e.target.value))}
                        onPaste={(e) => onPasteAt(e, r.key)}
                      />
                    </td>
                  </tr>
                ))}
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={3} className="px-3 py-6 text-center text-muted-foreground">
                      No products match.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <SheetFooter className="shrink-0 flex-row gap-2 border-t border-border bg-background/60 px-6 py-4 backdrop-blur">
          <Button variant="ghost" className="flex-1" onClick={() => onOpenChange(false)}>
            Close
          </Button>
          <Button variant="aurora" className="flex-1" onClick={saveGrid} disabled={saving}>
            {saving ? <Loader2 className="animate-spin" /> : <Save />} Save stock
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
