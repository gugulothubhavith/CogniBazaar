import type { ColumnMeta, TableMeta } from "./table-registry";

/**
 * Translate the browser's filter/sort/search parameters into a Prisma query.
 *
 * Pure and Prisma-free so the translation can be tested directly. Everything
 * here is built from the column registry, never from raw caller strings — an
 * unknown column or operator is dropped rather than passed through, which is
 * what keeps a table browser from becoming an arbitrary query endpoint.
 */

export type FilterOp =
  | "equals"
  | "not"
  | "contains"
  | "startsWith"
  | "endsWith"
  | "gt"
  | "gte"
  | "lt"
  | "lte"
  | "in"
  | "isNull"
  | "isNotNull";

export type Filter = { field: string; op: FilterOp; value?: string };

const STRING_OPS: FilterOp[] = [
  "equals",
  "not",
  "contains",
  "startsWith",
  "endsWith",
  "in",
  "isNull",
  "isNotNull",
];
const NUMBER_OPS: FilterOp[] = ["equals", "not", "gt", "gte", "lt", "lte", "in", "isNull", "isNotNull"];
const DATE_OPS: FilterOp[] = ["gt", "gte", "lt", "lte", "equals", "isNull", "isNotNull"];
const BOOL_OPS: FilterOp[] = ["equals", "isNull", "isNotNull"];

/** Which operators make sense for a column's type — drives the UI's operator dropdown. */
export function opsForType(type: string): FilterOp[] {
  if (type === "String") return STRING_OPS;
  if (type === "Int" || type === "Float" || type === "BigInt" || type === "Decimal") return NUMBER_OPS;
  if (type === "DateTime") return DATE_OPS;
  if (type === "Boolean") return BOOL_OPS;
  return ["equals", "isNull", "isNotNull"];
}

/**
 * Coerce a filter's string value to the column's type.
 *
 * Returns `undefined` for a value that cannot be represented — a stray letter
 * in a numeric filter yields no clause at all rather than `NaN`, which Prisma
 * would either reject or silently match nothing against.
 */
function coerce(type: string, raw: string): unknown {
  if (type === "Int" || type === "BigInt") {
    const n = Number.parseInt(raw, 10);
    return Number.isFinite(n) ? n : undefined;
  }
  if (type === "Float" || type === "Decimal") {
    const n = Number.parseFloat(raw);
    return Number.isFinite(n) ? n : undefined;
  }
  if (type === "Boolean") {
    if (raw === "true") return true;
    if (raw === "false") return false;
    return undefined;
  }
  if (type === "DateTime") {
    const d = new Date(raw);
    return Number.isNaN(d.getTime()) ? undefined : d;
  }
  return raw;
}

function columnOf(table: TableMeta, field: string): ColumnMeta | undefined {
  return table.columns.find((c) => c.name === field);
}

/** Build the Prisma `where` clause for one filter, or null if it isn't usable. */
function clauseFor(table: TableMeta, filter: Filter): Record<string, unknown> | null {
  const col = columnOf(table, filter.field);
  // Unknown or non-filterable column: drop it. Never fall through to raw access.
  if (!col || !col.filterable) return null;
  if (!opsForType(col.type).includes(filter.op)) return null;

  if (filter.op === "isNull") return { [col.name]: null };
  if (filter.op === "isNotNull") return { [col.name]: { not: null } };

  const raw = filter.value ?? "";
  if (raw === "") return null;

  if (filter.op === "in") {
    const values = raw
      .split(",")
      .map((v) => coerce(col.type, v.trim()))
      .filter((v) => v !== undefined);
    return values.length > 0 ? { [col.name]: { in: values } } : null;
  }

  const value = coerce(col.type, raw);
  if (value === undefined) return null;

  if (filter.op === "equals") return { [col.name]: value };
  if (filter.op === "not") return { [col.name]: { not: value } };

  // Case-insensitive substring matching, which is what an operator typing a
  // fragment of an email or a title actually expects.
  if (filter.op === "contains" || filter.op === "startsWith" || filter.op === "endsWith") {
    return { [col.name]: { [filter.op]: value, mode: "insensitive" } };
  }

  return { [col.name]: { [filter.op]: value } };
}

export type BuiltQuery = {
  where: Record<string, unknown>;
  orderBy: Record<string, "asc" | "desc"> | undefined;
  select: Record<string, true>;
  skip: number;
  take: number;
  /** Filters that were rejected, so the UI can say so instead of silently ignoring them. */
  droppedFilters: Filter[];
};

export type QueryInput = {
  filters?: Filter[];
  search?: string;
  sortField?: string;
  sortDirection?: "asc" | "desc";
  page?: number;
  pageSize?: number;
  /** Include columns marked bulky (embeddings and similar). Off by default. */
  includeBulky?: boolean;
};

export const MAX_PAGE_SIZE = 200;

export function buildQuery(table: TableMeta, input: QueryInput): BuiltQuery {
  const and: Record<string, unknown>[] = [];
  const droppedFilters: Filter[] = [];

  for (const filter of input.filters ?? []) {
    const clause = clauseFor(table, filter);
    if (clause) and.push(clause);
    else droppedFilters.push(filter);
  }

  // Free-text search spans every string column, so an operator can paste an id,
  // an email or a fragment of a title into one box without knowing the schema.
  const term = input.search?.trim();
  if (term) {
    const searchable = table.columns.filter((c) => c.searchable);
    if (searchable.length > 0) {
      and.push({
        OR: searchable.map((c) => ({ [c.name]: { contains: term, mode: "insensitive" } })),
      });
    }
  }

  const sortCol = input.sortField ? columnOf(table, input.sortField) : undefined;
  const sort: { field: string; direction: "asc" | "desc" } | null = sortCol
    ? { field: sortCol.name, direction: input.sortDirection === "asc" ? "asc" : "desc" }
    : table.defaultSort;

  const pageSize = Math.min(Math.max(1, input.pageSize ?? 50), MAX_PAGE_SIZE);
  const page = Math.max(1, input.page ?? 1);

  const select: Record<string, true> = {};
  for (const c of table.columns) {
    if (c.bulky && !input.includeBulky) continue;
    select[c.name] = true;
  }

  return {
    where: and.length > 0 ? { AND: and } : {},
    orderBy: sort ? { [sort.field]: sort.direction } : undefined,
    select,
    skip: (page - 1) * pageSize,
    take: pageSize,
    droppedFilters,
  };
}

/**
 * Make a row safe to serialise.
 *
 * `BigInt` has no JSON representation and throws on `JSON.stringify`; `Date`
 * is normalised to ISO so the client never has to guess a format.
 */
export function serialiseRow(row: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(row)) {
    if (typeof v === "bigint") out[k] = v.toString();
    else if (v instanceof Date) out[k] = v.toISOString();
    else out[k] = v;
  }
  return out;
}
