import { Controller, Get, Header, Query, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import { Roles } from "../common/decorators/roles.decorator";
import { JwtAuthGuard } from "../common/guards/jwt-auth.guard";
import { RolesGuard } from "../common/guards/roles.guard";
import { PermissionsGuard } from "../rbac/permissions.guard";
import { RequirePermissions } from "../rbac/require-permissions.decorator";
import { toCsv } from "./aggregate";
import { AnalyticsService } from "./analytics.service";
import { BreakdownDto, CohortDto, ExportDto, RangeDto } from "./dto";

@ApiTags("analytics")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
@Roles("admin")
@RequirePermissions("analytics:read")
@Controller("analytics")
export class AnalyticsController {
  constructor(private readonly analytics: AnalyticsService) {}

  @Get("overview")
  @ApiOperation({ summary: "Every panel for the analytics dashboard's first paint" })
  overview(@Query() q: RangeDto) {
    return this.analytics.overview(this.analytics.resolveRange(q.from, q.to, q.days));
  }

  @Get("revenue")
  revenue(@Query() q: RangeDto) {
    return this.analytics.revenue(this.analytics.resolveRange(q.from, q.to, q.days));
  }

  @Get("funnel")
  funnel(@Query() q: RangeDto) {
    return this.analytics.funnel(this.analytics.resolveRange(q.from, q.to, q.days));
  }

  @Get("cohorts")
  cohorts(@Query() q: CohortDto) {
    return this.analytics.cohorts(q.months ?? 6);
  }

  @Get("performance")
  performance(@Query() q: BreakdownDto) {
    return this.analytics.performance(
      this.analytics.resolveRange(q.from, q.to, q.days),
      q.limit ?? 10,
    );
  }

  @Get("payments")
  payments(@Query() q: RangeDto) {
    return this.analytics.payments(this.analytics.resolveRange(q.from, q.to, q.days));
  }

  @Get("inventory")
  inventory() {
    return this.analytics.inventory();
  }

  @Get("support")
  support(@Query() q: RangeDto) {
    return this.analytics.support(this.analytics.resolveRange(q.from, q.to, q.days));
  }

  /**
   * CSV export.
   *
   * Gated behind `analytics:export` rather than `analytics:read` — reading a
   * chart on screen and walking out with the underlying dataset are different
   * acts, and the read-only auditor role is granted both deliberately.
   */
  @Get("export")
  @RequirePermissions("analytics:export")
  @Header("Content-Type", "text/csv; charset=utf-8")
  @Header("Content-Disposition", 'attachment; filename="cognibazaar-analytics.csv"')
  async export(@Query() q: ExportDto): Promise<string> {
    const range = this.analytics.resolveRange(q.from, q.to, q.days);
    const dataset = q.dataset ?? "revenue";

    if (dataset === "revenue") {
      const { series } = await this.analytics.revenue(range);
      return toCsv(series);
    }
    if (dataset === "payments") {
      const { byMethod } = await this.analytics.payments(range);
      return toCsv(byMethod);
    }

    const performance = await this.analytics.performance(range, 50);
    const rows = performance[dataset as keyof typeof performance] ?? [];
    return toCsv(rows as unknown as Record<string, unknown>[]);
  }
}
