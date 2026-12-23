import { Controller, Delete, Get, Query, Req, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import type { Request } from "express";
import { type AuthUser, CurrentUser } from "../common/decorators/current-user.decorator";
import { Roles } from "../common/decorators/roles.decorator";
import { JwtAuthGuard } from "../common/guards/jwt-auth.guard";
import { RolesGuard } from "../common/guards/roles.guard";
import { RevenueSeriesDto } from "./dto";
import { ExecutiveService } from "./executive.service";
import { PermissionsGuard } from "../rbac/permissions.guard";
import { RequirePermissions } from "../rbac/require-permissions.decorator";

// Real-time executive dashboard — all routes admin-only, read-only.
@ApiTags("executive")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
@Roles("admin")
@RequirePermissions("analytics:read")
@Controller("executive")
export class ExecutiveController {
  constructor(private readonly executive: ExecutiveService) {}

  // Rich KPI snapshot computed from real data.
  @Get("overview")
  overview() {
    return this.executive.overview();
  }

  // Unified live activity feed, newest first, take 20.
  @Get("activity")
  activity(@CurrentUser("sub") userId: string) {
    return this.executive.activity(userId);
  }

  /**
   * Clear the live activity feed — for the caller only.
   *
   * The feed is derived from real orders, users, complaints and audit entries,
   * so this records a per-operator watermark instead of deleting anything.
   * Nothing leaves the database and no colleague's view changes.
   */
  @Delete("activity")
  @RequirePermissions("analytics:read")
  clearActivity(@CurrentUser() user: AuthUser, @Req() req: Request) {
    return this.executive.clearActivity(user, req.ip ?? null);
  }

  // Daily revenue + orders for the last N days (default 14).
  @Get("revenue-series")
  revenueSeries(@Query() query: RevenueSeriesDto) {
    return this.executive.revenueSeries(query.days ?? 14);
  }
}
