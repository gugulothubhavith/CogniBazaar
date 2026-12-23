import {
  Body,
  Controller,
  Get,
  Header,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { Roles } from "../common/decorators/roles.decorator";
import { JwtAuthGuard } from "../common/guards/jwt-auth.guard";
import { RolesGuard } from "../common/guards/roles.guard";
import type { Request } from "express";
import { toCsv } from "../analytics/aggregate";
import { type AuthUser, CurrentUser } from "../common/decorators/current-user.decorator";
import { DbadminService } from "./dbadmin.service";
import { CreateBackupDto } from "./dto";
import { BrowseTableDto, UpdateRowFieldDto } from "./table-browser.dto";
import { TableBrowserService } from "./table-browser.service";
import type { Filter } from "./table-query";
import { PermissionsGuard } from "../rbac/permissions.guard";
import { RequirePermissions } from "../rbac/require-permissions.decorator";

@ApiTags("database")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
@Roles("admin")
@RequirePermissions("database:read")
@Controller("database")
export class DbadminController {
  constructor(
    private readonly dbadmin: DbadminService,
    private readonly browser: TableBrowserService,
  ) {}

  // ── Table browser ──────────────────────────────────────────────────────────

  @Get("tables")
  tables() {
    return this.browser.tables();
  }

  @Get("tables/:model/schema")
  tableSchema(@Param("model") model: string) {
    return this.browser.schema(model);
  }

  @Get("tables/:model/rows")
  tableRows(@Param("model") model: string, @Query() q: BrowseTableDto) {
    return this.browser.rows(model, toQueryInput(q));
  }

  @Get("tables/:model/rows/:id")
  tableRow(@Param("model") model: string, @Param("id") id: string) {
    return this.browser.row(model, id);
  }

  /**
   * Direct row edit.
   *
   * Separately permissioned from browsing: reading a table to answer a support
   * question and rewriting a row by hand are very different acts, and most
   * staff should be able to do only the first.
   */
  @Patch("tables/:model/rows/:id")
  @RequirePermissions("database:write")
  updateRow(
    @Param("model") model: string,
    @Param("id") id: string,
    @Body() dto: UpdateRowFieldDto,
    @CurrentUser() user: AuthUser,
    @Req() req: Request,
  ) {
    return this.browser.updateField(model, id, dto.field, dto.value, user, req.ip ?? null);
  }

  @Get("tables/:model/export")
  @RequirePermissions("database:export")
  @Header("Content-Type", "text/csv; charset=utf-8")
  @Header("Content-Disposition", 'attachment; filename="table-export.csv"')
  async exportTable(@Param("model") model: string, @Query() q: BrowseTableDto): Promise<string> {
    const rows = await this.browser.exportCsv(model, toQueryInput(q));
    return toCsv(rows);
  }

  // ── Introspection ──
  @Get("overview")
  overview() {
    return this.dbadmin.overview();
  }

  @Get("health")
  health() {
    return this.dbadmin.health();
  }

  @Get("metrics")
  metrics() {
    return this.dbadmin.metrics();
  }

  // ── Backups ──
  @Get("backups")
  backups() {
    return this.dbadmin.backups();
  }

  @Post("backup")
  backup(@Body() dto: CreateBackupDto) {
    return this.dbadmin.createBackup(dto);
  }

  @Post("restore/:id")
  restore(@Param("id") id: string) {
    return this.dbadmin.restore(id);
  }
}

/**
 * Parse the browser's query string into the shape `buildQuery` expects.
 *
 * `filters` is JSON in a query param; a malformed payload yields no filters
 * rather than a 500, since the grid is perfectly usable unfiltered.
 */
function toQueryInput(q: BrowseTableDto) {
  let filters: Filter[] = [];
  if (q.filters) {
    try {
      const parsed: unknown = JSON.parse(q.filters);
      if (Array.isArray(parsed)) filters = parsed as Filter[];
    } catch {
      filters = [];
    }
  }
  return {
    filters,
    search: q.search,
    sortField: q.sortField,
    sortDirection: q.sortDirection,
    page: q.page,
    pageSize: q.pageSize,
    includeBulky: q.includeBulky === "true",
  };
}
