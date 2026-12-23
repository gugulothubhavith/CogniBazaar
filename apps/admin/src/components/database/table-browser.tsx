import { Badge, Button, Card, Input, Select, Spinner } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { API_BASE, ApiError, api, getToken } from "@/lib/api";
import type { DbColumn, DbFilter, DbFilterOp } from "@/lib/types";
import { useQuery } from "@tanstack/react-query";
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Filter as FilterIcon,
  Search,
  Table2,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";

const OP_LABELS: Record<DbFilterOp, string> = {
  equals: "is",
  not: "is not",
  contains: "contains",
  startsWith: "starts with",
  endsWith: "ends with",
  gt: ">",
  gte: "≥",
  lt: "<",
  lte: "≤",
  in: "is one of",
  isNull: "is empty",
  isNotNull: "is not empty",
};

/** Operators that take no value — the input is hidden for these. */
const VALUELESS: DbFilterOp[] = ["isNull", "isNotNull"];

/**
 * Render a cell.
 *
 * Values are stringified rather than trusted as React nodes, and long strings
 * are clipped with the full value on hover — a description column would
 * otherwise make one row a screen tall.
 */
function Cell({ value }: { value: unknown }) {
  if (value === null || value === undefined) {
    return <span className="text-muted-foreground/50">null</span>;
  }
  if (typeof value === "boolean") {
    return <Badge tone={value ? "success" : "muted"}>{String(value)}</Badge>;
  }
  const s = typeof value === "object" ? JSON.stringify(value) : String(value);
  const clipped = s.length > 60;
  return (
    <span title={clipped ? s : undefined} className="tabular-nums">
      {clipped ? `${s.slice(0, 60)}…` : s}
    </span>
  );
}

function FilterRow({
  filter,
  columns,
  onChange,
  onRemove,
}: {
  filter: DbFilter;
  columns: DbColumn[];
  onChange: (f: DbFilter) => void;
  onRemove: () => void;
}) {
  const column = columns.find((c) => c.name === filter.field);
  const operators = column?.operators ?? [];
  const needsValue = !VALUELESS.includes(filter.op);

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Select
        className="w-44"
        value={filter.field}
        onChange={(e) => {
          const next = columns.find((c) => c.name === e.target.value);
          // Switching column can invalidate the operator (a date has no
          // "contains"), so reset to the first one the new column supports.
          onChange({
            field: e.target.value,
            op: next?.operators[0] ?? "equals",
            value: "",
          });
        }}
      >
        {columns
          .filter((c) => c.filterable)
          .map((c) => (
            <option key={c.name} value={c.name}>
              {c.name}
            </option>
          ))}
      </Select>

      <Select
        className="w-36"
        value={filter.op}
        onChange={(e) => onChange({ ...filter, op: e.target.value as DbFilterOp })}
      >
        {operators.map((op) => (
          <option key={op} value={op}>
            {OP_LABELS[op]}
          </option>
        ))}
      </Select>

      {needsValue && (
        <Input
          className="w-52"
          value={filter.value ?? ""}
          placeholder={
            filter.op === "in"
              ? "comma, separated, values"
              : column?.type === "DateTime"
                ? "2026-08-01"
                : column?.type ?? "value"
          }
          onChange={(e) => onChange({ ...filter, value: e.target.value })}
        />
      )}

      <Button variant="ghost" onClick={onRemove} aria-label="Remove filter">
        <X className="size-4" />
      </Button>
    </div>
  );
}

export function TableBrowser() {
  const toast = useToast();
  const [model, setModel] = useState<string>("");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [filters, setFilters] = useState<DbFilter[]>([]);
  const [sortField, setSortField] = useState<string | undefined>();
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("desc");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);

  const tablesQ = useQuery({ queryKey: ["db-tables"], queryFn: api.dbTables });

  // Default to the table an operator most often wants, not the alphabetical first.
  useEffect(() => {
    if (!model && tablesQ.data?.length) {
      setModel(tablesQ.data.find((t) => t.model === "Order")?.model ?? tablesQ.data[0].model);
    }
  }, [tablesQ.data, model]);

  // Debounced so typing a search term doesn't fire a query per keystroke.
  useEffect(() => {
    const id = setTimeout(() => setDebouncedSearch(search), 350);
    return () => clearTimeout(id);
  }, [search]);

  // Any change to what's being asked for resets to page 1 — staying on page 7
  // of a newly filtered result set shows an empty grid that looks like no matches.
  // biome-ignore lint/correctness/useExhaustiveDependencies: resetting on query change is the intent
  useEffect(() => setPage(1), [model, debouncedSearch, filters, pageSize]);

  const schemaQ = useQuery({
    queryKey: ["db-schema", model],
    queryFn: () => api.dbTableSchema(model),
    enabled: Boolean(model),
  });

  const rowsQ = useQuery({
    queryKey: ["db-rows", model, debouncedSearch, filters, sortField, sortDirection, page, pageSize],
    queryFn: () =>
      api.dbTableRows(model, {
        filters,
        search: debouncedSearch,
        sortField,
        sortDirection,
        page,
        pageSize,
      }),
    enabled: Boolean(model),
  });

  const table = tablesQ.data?.find((t) => t.model === model);
  const columns = schemaQ.data?.columns ?? [];
  const rows = rowsQ.data?.rows ?? [];
  const visibleColumns = rowsQ.data?.columns ?? [];
  const total = rowsQ.data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  async function exportCsv() {
    try {
      const res = await fetch(`${API_BASE}${api.dbTableExportPath(model, { filters, search: debouncedSearch })}`, {
        headers: { Authorization: `Bearer ${getToken() ?? ""}` },
      });
      if (!res.ok) {
        // 403 here means the operator has database:read but not database:export.
        toast.error(res.status === 403 ? "You don't have permission to export." : "Export failed.");
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${model}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : "Export failed.");
    }
  }

  function toggleSort(field: string) {
    if (sortField === field) {
      setSortDirection((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortField(field);
      setSortDirection("desc");
    }
  }

  return (
    <div className="space-y-4">
      <Card className="p-4">
        <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-52 flex-1">
            <label className="mb-1 block text-xs font-semibold text-muted-foreground" htmlFor="db-table">
              Table
            </label>
            <Select id="db-table" value={model} onChange={(e) => setModel(e.target.value)}>
              {(tablesQ.data ?? []).map((t) => (
                <option key={t.model} value={t.model}>
                  {t.label} ({t.columns})
                </option>
              ))}
            </Select>
          </div>

          <div className="min-w-52 flex-[2]">
            <label className="mb-1 block text-xs font-semibold text-muted-foreground" htmlFor="db-search">
              Search
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="db-search"
                className="pl-9"
                value={search}
                placeholder="Across every text column…"
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>

          <Button
            variant="secondary"
            onClick={() => {
              const first = columns.find((c) => c.filterable);
              if (!first) return;
              setFilters((f) => [...f, { field: first.name, op: first.operators[0] ?? "equals", value: "" }]);
            }}
          >
            <FilterIcon className="size-4" /> Add filter
          </Button>

          <Button variant="secondary" onClick={exportCsv}>
            <Download className="size-4" /> CSV
          </Button>
        </div>

        {filters.length > 0 && (
          <div className="mt-4 space-y-2 border-t border-border pt-4">
            {filters.map((f, i) => (
              <FilterRow
                // Index is a stable identity here: filters are only ever
                // appended, edited in place, or removed — never reordered.
                // biome-ignore lint/suspicious/noArrayIndexKey: positional filter rows
                key={i}
                filter={f}
                columns={columns}
                onChange={(next) => setFilters((all) => all.map((x, j) => (j === i ? next : x)))}
                onRemove={() => setFilters((all) => all.filter((_, j) => j !== i))}
              />
            ))}
            <Button variant="ghost" onClick={() => setFilters([])}>
              Clear all filters
            </Button>
          </div>
        )}

        {(rowsQ.data?.droppedFilters.length ?? 0) > 0 && (
          <p className="mt-3 text-sm text-warning">
            {rowsQ.data?.droppedFilters.length} filter(s) ignored — the value didn't match the
            column's type.
          </p>
        )}

        {table && table.redactedColumns.length > 0 && (
          <p className="mt-3 text-xs text-muted-foreground">
            {table.redactedColumns.join(", ")} {table.redactedColumns.length === 1 ? "is" : "are"}{" "}
            withheld from this view — credentials are never readable here.
          </p>
        )}
      </Card>

      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3">
          <p className="text-sm">
            <span className="font-semibold">{total.toLocaleString()}</span>{" "}
            {total === 1 ? "row" : "rows"}
            {rowsQ.isFetching && <Spinner className="ml-2 inline size-3.5" />}
          </p>
          <div className="flex items-center gap-2">
            <Select
              className="w-24"
              value={String(pageSize)}
              onChange={(e) => setPageSize(Number(e.target.value))}
            >
              {[25, 50, 100, 200].map((n) => (
                <option key={n} value={n}>
                  {n}/page
                </option>
              ))}
            </Select>
            <Button variant="ghost" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
              <ChevronLeft className="size-4" />
            </Button>
            <span className="text-sm tabular-nums text-muted-foreground">
              {page} / {totalPages}
            </span>
            <Button variant="ghost" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
              <ChevronRight className="size-4" />
            </Button>
          </div>
        </div>

        {rowsQ.isLoading ? (
          <div className="grid place-items-center py-16">
            <Spinner className="size-6" />
          </div>
        ) : rows.length === 0 ? (
          <div className="grid place-items-center gap-2 py-16 text-center">
            <Table2 className="size-8 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">
              No rows match. {filters.length > 0 || search ? "Try loosening the filters." : ""}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-secondary/40">
                <tr>
                  {visibleColumns.map((c) => (
                    <th key={c} className="whitespace-nowrap px-3 py-2 text-left">
                      <button
                        type="button"
                        onClick={() => toggleSort(c)}
                        className="inline-flex items-center gap-1 text-xs font-bold uppercase tracking-wider text-muted-foreground hover:text-foreground"
                      >
                        {c}
                        {sortField === c && <span>{sortDirection === "asc" ? "↑" : "↓"}</span>}
                      </button>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((row, i) => (
                  <tr
                    // Row ids are not guaranteed across every model (join tables
                    // have composite keys), so fall back to the page position.
                    key={String(row.id ?? `${page}-${i}`)}
                    className="border-t border-border hover:bg-secondary/20"
                  >
                    {visibleColumns.map((c) => (
                      <td key={c} className="max-w-xs truncate px-3 py-2">
                        <Cell value={row[c]} />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
