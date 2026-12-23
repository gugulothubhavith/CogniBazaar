import { CATEGORIES } from "@/lib/categories";
import type { Product } from "@/lib/data/catalog";
import { type ProductDraft, buildLocalProduct } from "@/lib/data/product-factory";

// Columns for the seller bulk import/export template (order matters).
const COLUMNS = [
  "title",
  "brand",
  "categorySlug",
  "subcategory",
  "emoji",
  "price",
  "mrp",
  "stock",
  "description",
  "highlights", // pipe-separated
  "images", // pipe-separated
] as const;

function escape(v: string): string {
  return /[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
}

/** Serialize products to a CSV string matching the import template. */
export function productsToCsv(products: Product[]): string {
  const rows = products.map((p) =>
    [
      p.title,
      p.brand,
      p.categorySlug,
      p.subcategory,
      p.emoji,
      String(p.price),
      String(p.mrp),
      String(p.stock),
      p.description ?? "",
      (p.highlights ?? []).join(" | "),
      (p.images ?? []).join(" | "),
    ]
      .map((c) => escape(String(c ?? "")))
      .join(","),
  );
  return [COLUMNS.join(","), ...rows].join("\n");
}

/** A blank CSV with just the header row, for the "download template" action. */
export function csvTemplate(): string {
  return `${COLUMNS.join(",")}\nWireless Headphones,Acme,electronics,Headphones,🎧,2999,4999,25,Great sound,Noise cancelling | 30h battery,https://images.unsplash.com/photo-1`;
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

export type CsvImportResult = { products: Product[]; errors: string[] };

/** Parse a CSV string into local Products, skipping malformed rows. */
export function parseProductsCsv(text: string): CsvImportResult {
  const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
  const errors: string[] = [];
  const products: Product[] = [];
  if (lines.length === 0) return { products, errors: ["Empty file"] };

  const header = parseLine(lines[0]).map((h) => h.trim().toLowerCase());
  const idx = (name: string) => header.indexOf(name);
  const validCats = new Set(CATEGORIES.map((c) => c.slug));

  for (let i = 1; i < lines.length; i++) {
    const cells = parseLine(lines[i]);
    const get = (name: string) => (idx(name) >= 0 ? (cells[idx(name)] ?? "").trim() : "");
    const title = get("title");
    if (!title) {
      errors.push(`Row ${i + 1}: missing title — skipped`);
      continue;
    }
    const price = Number(get("price")) || 0;
    if (price <= 0) {
      errors.push(`Row ${i + 1}: invalid price — skipped`);
      continue;
    }
    let categorySlug = get("categoryslug") || get("category");
    if (!validCats.has(categorySlug)) categorySlug = CATEGORIES[0]?.slug ?? "electronics";

    const draft: ProductDraft = {
      title,
      brand: get("brand"),
      categorySlug,
      subcategory: get("subcategory"),
      emoji: get("emoji") || "📦",
      price,
      mrp: Number(get("mrp")) || price,
      stock: Number(get("stock")) || 0,
      sizes: [],
      images: get("images")
        .split("|")
        .map((s) => s.trim())
        .filter(Boolean),
      description: get("description"),
      highlights: get("highlights")
        .split("|")
        .map((s) => s.trim())
        .filter(Boolean),
      specifications: [],
      variants: [],
      colors: [],
      showcase: [],
    };
    products.push(buildLocalProduct(draft));
  }
  return { products, errors };
}
