import { Prisma } from "@prisma/client";

/**
 * Metadata for the Database Center's table browser.
 *
 * Derived from Prisma's DMMF rather than hand-written: there are 54 models, and
 * a hand-maintained list would drift silently the moment somebody adds a column
 * — showing operators a table that is quietly missing a field.
 *
 * The one thing that is *not* derived is which columns are secret. That list is
 * explicit and deny-first, because getting it wrong means dumping password
 * hashes and TOTP seeds into an admin table and a CSV export.
 */

/**
 * Columns never returned, for any model, in any view.
 *
 * Matched on exact field name. Credentials and second-factor seeds are the
 * whole point of this list: an operator browsing the `User` table has no reason
 * to see a hash, and every reason not to be able to walk off with one.
 */
const SECRET_FIELDS: ReadonlySet<string> = new Set([
  "passwordHash",
  "twoFactorSecret",
  "codeHash",
  "tokenHash",
  "secret",
  "privateKey",
  "apiKey",
  "accessToken",
  "refreshToken",
]);

/**
 * Columns hidden by default because they are enormous and unreadable, not
 * because they are secret. An embedding is 768 floats of JSON; rendering it in
 * a table cell would push every other column off the screen.
 */
const BULKY_FIELDS: ReadonlySet<string> = new Set(["embedding"]);

export type ColumnMeta = {
  name: string;
  /** Prisma scalar type: String | Int | Float | Boolean | DateTime | Json | BigInt | Decimal */
  type: string;
  required: boolean;
  /** Filterable with the operators the UI offers for this type. */
  filterable: boolean;
  /** Included in free-text search (string columns only). */
  searchable: boolean;
  /** Hidden by default in the grid; still fetchable via row detail. */
  bulky: boolean;
};

export type TableMeta = {
  model: string;
  label: string;
  /** Lowercase Prisma client accessor, e.g. `orderItem`. */
  accessor: string;
  columns: ColumnMeta[];
  relations: { name: string; type: string; list: boolean }[];
  /** Field to order by when the caller does not choose — newest-first where possible. */
  defaultSort: { field: string; direction: "asc" | "desc" } | null;
  hasId: boolean;
};

const FILTERABLE_TYPES = new Set(["String", "Int", "Float", "Boolean", "DateTime", "BigInt", "Decimal"]);

/** `OrderItem` → `orderItem`, matching the Prisma client's property name. */
function accessorFor(model: string): string {
  return model.charAt(0).toLowerCase() + model.slice(1);
}

/** `OrderItem` → `Order Item`, for a heading a human reads. */
function labelFor(model: string): string {
  return model.replace(/([a-z0-9])([A-Z])/g, "$1 $2");
}

function buildTable(model: Prisma.DMMF.Model): TableMeta {
  const columns: ColumnMeta[] = [];
  const relations: { name: string; type: string; list: boolean }[] = [];

  for (const field of model.fields) {
    if (field.kind === "object") {
      relations.push({ name: field.name, type: field.type, list: field.isList });
      continue;
    }
    // Scalar lists have no SQL column of their own in this schema.
    if (field.isList) continue;
    if (SECRET_FIELDS.has(field.name)) continue;

    columns.push({
      name: field.name,
      type: field.type,
      required: field.isRequired,
      filterable: FILTERABLE_TYPES.has(field.type),
      searchable: field.type === "String" && !BULKY_FIELDS.has(field.name),
      bulky: BULKY_FIELDS.has(field.name),
    });
  }

  // Newest-first is almost always what an operator wants; fall back to id so
  // pagination is at least stable for models with no timestamp.
  const sortField =
    columns.find((c) => c.name === "createdAt")?.name ??
    columns.find((c) => c.type === "DateTime")?.name ??
    columns.find((c) => c.name === "id")?.name ??
    null;

  return {
    model: model.name,
    label: labelFor(model.name),
    accessor: accessorFor(model.name),
    columns,
    relations,
    defaultSort: sortField ? { field: sortField, direction: "desc" } : null,
    hasId: columns.some((c) => c.name === "id"),
  };
}

/** Every browsable table, keyed by model name. Built once at module load. */
export const TABLES: ReadonlyMap<string, TableMeta> = new Map(
  Prisma.dmmf.datamodel.models.map((m) => [m.name, buildTable(m)]),
);

/**
 * Resolve a caller-supplied model name.
 *
 * Returns null for anything not in the registry. This is the allowlist that
 * stops `?model=$queryRaw` or a typo reaching the Prisma client by string
 * indexing, so it must stay a lookup and never become a permissive coercion.
 */
export function resolveTable(model: string | undefined): TableMeta | null {
  if (!model) return null;
  return TABLES.get(model) ?? null;
}

export function isSecretField(name: string): boolean {
  return SECRET_FIELDS.has(name);
}

/** Summary list for the table picker: name, label and row-count-friendly accessor. */
export function tableSummaries() {
  return [...TABLES.values()]
    .map((t) => ({
      model: t.model,
      label: t.label,
      accessor: t.accessor,
      columns: t.columns.length,
      // Surfaced so the UI can warn that a table has redacted fields rather
      // than leaving an operator wondering why a column they expect is absent.
      redactedColumns: Prisma.dmmf.datamodel.models
        .find((m) => m.name === t.model)
        ?.fields.filter((f) => SECRET_FIELDS.has(f.name))
        .map((f) => f.name) ?? [],
    }))
    .sort((a, b) => a.label.localeCompare(b.label));
}
