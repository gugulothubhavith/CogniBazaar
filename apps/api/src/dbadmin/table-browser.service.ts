import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { AuditService } from "../audit/audit.service";
import { PrismaService } from "../prisma/prisma.service";
import { type Filter, type QueryInput, buildQuery, opsForType, serialiseRow } from "./table-query";
import { type TableMeta, resolveTable, tableSummaries } from "./table-registry";

type Actor = { sub: string; email: string; role: string };

/**
 * Read-first browsing over every Prisma model.
 *
 * The Database Center previously exposed only aggregate counts and backups, so
 * answering "what does this one order actually look like" meant opening a SQL
 * client against production. This provides the rows, with filters built from
 * the schema rather than from caller strings.
 *
 * Writes are deliberately narrow: single-row field updates only, permission
 * gated, audited with before/after, and refused on any relation, id or secret
 * column. There is no bulk update and no delete — those belong in the module
 * that owns the business rule, not in a generic grid.
 */
@Injectable()
export class TableBrowserService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  /**
   * The Prisma delegate for a table.
   *
   * `resolveTable` has already checked the name against the registry, so the
   * index here can only reach a real model — this cast is the single place the
   * dynamic access happens, and it is downstream of the allowlist.
   */
  private delegate(table: TableMeta) {
    // biome-ignore lint/suspicious/noExplicitAny: dynamic model access, allowlisted upstream
    const client = this.prisma as any;
    const delegate = client[table.accessor];
    if (!delegate?.findMany) {
      throw new NotFoundException(`Table "${table.model}" is not queryable`);
    }
    return delegate;
  }

  /** Every browsable table, for the picker. */
  tables() {
    return tableSummaries();
  }

  /** Column metadata + the operators valid for each, so the UI can build filters. */
  schema(model: string) {
    const table = this.mustResolve(model);
    return {
      model: table.model,
      label: table.label,
      defaultSort: table.defaultSort,
      relations: table.relations,
      columns: table.columns.map((c) => ({ ...c, operators: opsForType(c.type) })),
    };
  }

  /** Filtered, sorted, paginated rows. */
  async rows(model: string, input: QueryInput) {
    const table = this.mustResolve(model);
    const delegate = this.delegate(table);
    const q = buildQuery(table, input);

    const [rows, total] = await Promise.all([
      delegate.findMany({
        where: q.where,
        orderBy: q.orderBy,
        select: q.select,
        skip: q.skip,
        take: q.take,
      }),
      delegate.count({ where: q.where }),
    ]);

    return {
      model: table.model,
      total,
      page: Math.floor(q.skip / q.take) + 1,
      pageSize: q.take,
      columns: Object.keys(q.select),
      rows: (rows as Record<string, unknown>[]).map(serialiseRow),
      // Surfaced rather than swallowed: an operator who typed "abc" into a
      // numeric filter should be told it was ignored, not shown unfiltered
      // results and left to assume the filter matched everything.
      droppedFilters: q.droppedFilters,
    };
  }

  /** One row with its immediate relations, for the detail drawer. */
  async row(model: string, id: string) {
    const table = this.mustResolve(model);
    if (!table.hasId) {
      throw new BadRequestException(`"${table.model}" has no id column to address a row by.`);
    }
    const delegate = this.delegate(table);

    const select: Record<string, unknown> = {};
    for (const c of table.columns) select[c.name] = true;
    // Relations are counted rather than expanded: a User with 10k orders would
    // otherwise return 10k rows into a detail drawer.
    for (const rel of table.relations) {
      if (rel.list) continue;
      select[rel.name] = { select: { id: true } };
    }

    const row = await delegate.findUnique({ where: { id }, select });
    if (!row) throw new NotFoundException("Row not found");

    return { model: table.model, row: serialiseRow(row as Record<string, unknown>) };
  }

  /**
   * Update a single scalar field.
   *
   * Refuses relations, ids and anything the registry redacted. A generic editor
   * that could rewrite a foreign key or a password hash would be a far bigger
   * hazard than the convenience is worth.
   */
  async updateField(
    model: string,
    id: string,
    field: string,
    value: unknown,
    actor: Actor,
    ip?: string | null,
  ) {
    const table = this.mustResolve(model);
    const column = table.columns.find((c) => c.name === field);

    if (!column) {
      // Covers both "no such column" and "redacted", without telling a caller
      // which — probing for the existence of a secret column is not useful.
      throw new BadRequestException(`"${field}" is not an editable column on ${table.model}.`);
    }
    if (field === "id") throw new BadRequestException("Primary keys cannot be edited.");
    if (table.relations.some((r) => r.name === field)) {
      throw new BadRequestException("Relations cannot be edited from the table browser.");
    }

    const delegate = this.delegate(table);
    const before = await delegate.findUnique({ where: { id }, select: { [field]: true } });
    if (!before) throw new NotFoundException("Row not found");

    const updated = await delegate.update({
      where: { id },
      data: { [field]: value },
      select: { [field]: true },
    });

    await this.audit.record({
      actor: { id: actor.sub, email: actor.email, role: actor.role },
      action: "database.row.update",
      entity: table.model,
      entityId: id,
      summary: `Edited ${table.model}.${field} directly in the Database Center`,
      meta: { field, from: before[field], to: updated[field] },
      ip,
    });

    return { ok: true, field, value: serialiseRow(updated as Record<string, unknown>)[field] };
  }

  /** Rows as CSV, capped so an export can't pull an entire table into memory. */
  async exportCsv(model: string, input: QueryInput, limit = 5000) {
    const table = this.mustResolve(model);
    const delegate = this.delegate(table);
    const q = buildQuery(table, { ...input, page: 1, pageSize: 1 });

    const rows = (await delegate.findMany({
      where: q.where,
      orderBy: q.orderBy,
      select: q.select,
      take: limit,
    })) as Record<string, unknown>[];

    return rows.map(serialiseRow);
  }

  private mustResolve(model: string): TableMeta {
    const table = resolveTable(model);
    if (!table) throw new NotFoundException(`Unknown table "${model}"`);
    return table;
  }
}

export type { Filter };
