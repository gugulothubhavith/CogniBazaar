import { buildQuery, opsForType, serialiseRow } from "./table-query";
import { TABLES, resolveTable, tableSummaries } from "./table-registry";
import type { TableMeta } from "./table-registry";

const user = () => {
  const t = resolveTable("User");
  if (!t) throw new Error("User table missing from registry");
  return t;
};

describe("table registry", () => {
  it("registers every Prisma model", () => {
    expect(TABLES.size).toBeGreaterThan(40);
  });

  it("never exposes credential columns", () => {
    // The single most important assertion in this file: a regression here
    // means password hashes and TOTP seeds in an admin grid and a CSV export.
    const forbidden = ["passwordHash", "twoFactorSecret", "codeHash", "tokenHash"];
    for (const table of TABLES.values()) {
      const leaked = table.columns.map((c) => c.name).filter((n) => forbidden.includes(n));
      expect({ table: table.model, leaked }).toEqual({ table: table.model, leaked: [] });
    }
  });

  it("still reports which columns were redacted, so their absence is explicable", () => {
    const users = tableSummaries().find((t) => t.model === "User");
    expect(users?.redactedColumns).toEqual(expect.arrayContaining(["passwordHash", "twoFactorSecret"]));
  });

  it("maps model names to the Prisma client accessor", () => {
    expect(resolveTable("OrderItem")?.accessor).toBe("orderItem");
    expect(resolveTable("User")?.accessor).toBe("user");
  });

  it("refuses anything not in the registry", () => {
    // This lookup is the allowlist standing between a query param and dynamic
    // Prisma access, so it must never coerce an unknown name into something.
    expect(resolveTable("$queryRaw")).toBeNull();
    expect(resolveTable("__proto__")).toBeNull();
    expect(resolveTable("constructor")).toBeNull();
    expect(resolveTable("")).toBeNull();
    expect(resolveTable(undefined)).toBeNull();
  });

  it("defaults to newest-first where a timestamp exists", () => {
    expect(resolveTable("Order")?.defaultSort).toEqual({ field: "createdAt", direction: "desc" });
  });
});

describe("opsForType", () => {
  it("offers substring operators only for strings", () => {
    expect(opsForType("String")).toContain("contains");
    expect(opsForType("Int")).not.toContain("contains");
    expect(opsForType("Boolean")).not.toContain("contains");
  });

  it("offers range operators for numbers and dates", () => {
    expect(opsForType("Int")).toEqual(expect.arrayContaining(["gt", "lt", "gte", "lte"]));
    expect(opsForType("DateTime")).toEqual(expect.arrayContaining(["gt", "lt"]));
  });
});

describe("buildQuery", () => {
  it("returns an empty where clause with no filters", () => {
    expect(buildQuery(user(), {}).where).toEqual({});
  });

  it("builds a case-insensitive contains clause", () => {
    const q = buildQuery(user(), { filters: [{ field: "email", op: "contains", value: "gmail" }] });
    expect(q.where).toEqual({ AND: [{ email: { contains: "gmail", mode: "insensitive" } }] });
  });

  it("coerces values to the column's type", () => {
    const order = resolveTable("Order") as TableMeta;
    const q = buildQuery(order, { filters: [{ field: "total", op: "gte", value: "500" }] });
    expect(q.where).toEqual({ AND: [{ total: { gte: 500 } }] });
  });

  it("drops a filter whose value cannot be coerced, and reports it", () => {
    const order = resolveTable("Order") as TableMeta;
    const q = buildQuery(order, { filters: [{ field: "total", op: "gte", value: "not-a-number" }] });
    // Silently returning every row would look like "the filter matched
    // everything" rather than "the filter was ignored".
    expect(q.where).toEqual({});
    expect(q.droppedFilters).toHaveLength(1);
  });

  it("drops a filter on an unknown column", () => {
    const q = buildQuery(user(), { filters: [{ field: "nope", op: "equals", value: "x" }] });
    expect(q.where).toEqual({});
    expect(q.droppedFilters).toHaveLength(1);
  });

  it("drops a filter on a redacted column", () => {
    // `passwordHash` is not in `columns`, so it is indistinguishable from a
    // non-existent field — which is the intended behaviour.
    const q = buildQuery(user(), { filters: [{ field: "passwordHash", op: "contains", value: "$2b$" }] });
    expect(q.where).toEqual({});
    expect(q.droppedFilters).toHaveLength(1);
  });

  it("drops an operator that doesn't apply to the column type", () => {
    const order = resolveTable("Order") as TableMeta;
    const q = buildQuery(order, { filters: [{ field: "total", op: "contains", value: "5" }] });
    expect(q.where).toEqual({});
    expect(q.droppedFilters).toHaveLength(1);
  });

  it("handles null checks without a value", () => {
    const q = buildQuery(user(), { filters: [{ field: "phone", op: "isNull" }] });
    expect(q.where).toEqual({ AND: [{ phone: null }] });
  });

  it("splits an `in` list and drops uncoercible members", () => {
    const order = resolveTable("Order") as TableMeta;
    const q = buildQuery(order, { filters: [{ field: "total", op: "in", value: "100, oops ,300" }] });
    expect(q.where).toEqual({ AND: [{ total: { in: [100, 300] } }] });
  });

  it("combines multiple filters with AND", () => {
    const q = buildQuery(user(), {
      filters: [
        { field: "role", op: "equals", value: "admin" },
        { field: "status", op: "equals", value: "active" },
      ],
    });
    expect((q.where.AND as unknown[]).length).toBe(2);
  });

  it("searches across every string column", () => {
    const q = buildQuery(user(), { search: "priya" });
    const or = (q.where.AND as { OR: Record<string, unknown>[] }[])[0]?.OR ?? [];
    expect(or.length).toBeGreaterThan(1);
    expect(or.every((c) => JSON.stringify(c).includes("insensitive"))).toBe(true);
  });

  it("never searches a redacted column", () => {
    const q = buildQuery(user(), { search: "$2b$" });
    expect(JSON.stringify(q.where)).not.toContain("passwordHash");
  });

  it("caps the page size", () => {
    // Without this an operator could ask for a million rows in one request.
    expect(buildQuery(user(), { pageSize: 99999 }).take).toBe(200);
    expect(buildQuery(user(), { pageSize: 0 }).take).toBe(1);
  });

  it("computes skip from the page number", () => {
    expect(buildQuery(user(), { page: 3, pageSize: 25 }).skip).toBe(50);
    // A page below 1 clamps rather than producing a negative skip.
    expect(buildQuery(user(), { page: -5, pageSize: 25 }).skip).toBe(0);
  });

  it("ignores an unknown sort column and falls back to the default", () => {
    const q = buildQuery(user(), { sortField: "; DROP TABLE users" });
    expect(q.orderBy).toEqual({ createdAt: "desc" });
  });

  it("honours a valid sort column and direction", () => {
    expect(buildQuery(user(), { sortField: "email", sortDirection: "asc" }).orderBy).toEqual({
      email: "asc",
    });
  });

  it("excludes bulky columns unless asked", () => {
    const product = resolveTable("Product") as TableMeta;
    expect(buildQuery(product, {}).select.embedding).toBeUndefined();
    expect(buildQuery(product, { includeBulky: true }).select.embedding).toBe(true);
  });

  it("never selects a redacted column", () => {
    expect(buildQuery(user(), {}).select.passwordHash).toBeUndefined();
  });
});

describe("serialiseRow", () => {
  it("converts dates to ISO strings", () => {
    expect(serialiseRow({ createdAt: new Date("2026-08-17T10:00:00Z") })).toEqual({
      createdAt: "2026-08-17T10:00:00.000Z",
    });
  });

  it("converts BigInt, which JSON.stringify would throw on", () => {
    expect(serialiseRow({ n: 9007199254740993n })).toEqual({ n: "9007199254740993" });
  });

  it("passes other values through untouched", () => {
    expect(serialiseRow({ a: 1, b: "x", c: null, d: true })).toEqual({ a: 1, b: "x", c: null, d: true });
  });
});
