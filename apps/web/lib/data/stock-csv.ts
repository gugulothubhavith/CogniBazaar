import type { Product, SizeStock } from "@/lib/data/catalog";

/**
 * Stock-only, size-aware bulk update sheet for sellers. Distinct from the
 * whole-product `csv.ts`: this only ever touches stock, matched by productId
 * (+ size), so a re-upload can never clobber price/description/images.
 *
 * One row per size when a product has sizes; otherwise a single row with a
 * blank `size`. Columns (order matters):
 *   productId, title, size, currentStock, newStock
 */
const COLUMNS = ["productId", "title", "size", "currentStock", "newStock"] as const;

function csvEscape(v: string): string {
  return /[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
}

/** One CSV row per product (or per size), with `newStock` pre-filled to current. */
export function stockTemplate(products: Product[]): string {
  const rows: string[] = [];
  for (const p of products) {
    if (p.sizes && p.sizes.length > 0) {
      for (const s of p.sizes) {
        rows.push(
          [p.id, p.title, s.label, String(s.stock), String(s.stock)]
            .map((c) => csvEscape(String(c)))
            .join(","),
        );
      }
    } else {
      rows.push(
        [p.id, p.title, "", String(p.stock), String(p.stock)]
          .map((c) => csvEscape(String(c)))
          .join(","),
      );
    }
  }
  return [COLUMNS.join(","), ...rows].join("\n");
}

/** Parse one CSV line respecting double-quoted fields. */
function parseLine(line: string): string[] {
  const out: string[] = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"') {
        if (line[i + 1] === '"') {
          cur += '"';
          i++;
        } else inQuotes = false;
      } else cur += ch;
    } else if (ch === '"') inQuotes = true;
    else if (ch === ",") {
      out.push(cur);
      cur = "";
    } else cur += ch;
  }
  out.push(cur);
  return out;
}

export type StockUpdate = { productId: string; size: string; newStock: number };
export type StockCsvResult = { updates: StockUpdate[]; errors: string[] };

/** Parse a bulk-stock CSV into `{ productId, size, newStock }` rows. */
export function parseStockCsv(text: string): StockCsvResult {
  const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
  const errors: string[] = [];
  const updates: StockUpdate[] = [];
  if (lines.length === 0) return { updates, errors: ["Empty file"] };

  const header = parseLine(lines[0]).map((h) => h.trim().toLowerCase());
  const idx = (name: string) => header.indexOf(name.toLowerCase());
  const pidCol = idx("productId");
  const newCol = idx("newStock");
  if (pidCol < 0 || newCol < 0) {
    return { updates, errors: ["Missing required columns: productId and newStock"] };
  }
  const sizeCol = idx("size");

  for (let i = 1; i < lines.length; i++) {
    const cells = parseLine(lines[i]);
    const productId = (cells[pidCol] ?? "").trim();
    if (!productId) {
      errors.push(`Row ${i + 1}: missing productId — skipped`);
      continue;
    }
    const raw = (cells[newCol] ?? "").trim();
    const newStock = Number(raw);
    if (raw === "" || !Number.isFinite(newStock) || newStock < 0) {
      errors.push(`Row ${i + 1}: invalid newStock "${raw}" — skipped`);
      continue;
    }
    const size = sizeCol >= 0 ? (cells[sizeCol] ?? "").trim() : "";
    updates.push({ productId, size, newStock: Math.floor(newStock) });
  }
  return { updates, errors };
}

export type ApplyStockResult = { updated: Product[]; changed: number; unmatched: number };

/**
 * Apply parsed stock updates to a catalog. Returns ONLY the products whose stock
 * actually changed (caller upserts them), plus counts for a summary toast.
 */
export function applyStockUpdates(products: Product[], updates: StockUpdate[]): ApplyStockResult {
  const byId = new Map<string, StockUpdate[]>();
  for (const u of updates) {
    const list = byId.get(u.productId) ?? [];
    list.push(u);
    byId.set(u.productId, list);
  }

  const updated: Product[] = [];
  const matchedIds = new Set<string>();

  for (const p of products) {
    const ups = byId.get(p.id);
    if (!ups || ups.length === 0) continue;
    matchedIds.add(p.id);

    let next: Product;

    if (p.sizes && p.sizes.length > 0) {
      const sizeMap = new Map(
        ups.filter((u) => u.size).map((u) => [u.size.toLowerCase(), u.newStock] as const),
      );
      let touched = false;
      const sizes: SizeStock[] = p.sizes.map((s) => {
        const v = sizeMap.get(s.label.toLowerCase());
        if (v !== undefined && v !== s.stock) {
          touched = true;
          return { ...s, stock: v };
        }
        return s;
      });
      if (!touched) continue;
      const total = sizes.reduce((n, s) => n + s.stock, 0);
      next = { ...p, sizes, stock: total, inStock: total > 0 };
    } else {
      // Use the blank-size row (or the first row) for a flat-stock product.
      const u = ups.find((x) => !x.size) ?? ups[0];
      if (u.newStock === p.stock) continue;
      next = { ...p, stock: u.newStock, inStock: u.newStock > 0 };
    }
    updated.push(next);
  }

  // Count updates whose productId matched no catalog product.
  let unmatched = 0;
  for (const id of byId.keys()) if (!matchedIds.has(id)) unmatched++;

  return { updated, changed: updated.length, unmatched };
}
