import { Body, Controller, Get, Param, Patch, Post, Query, Req, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import { Type } from "class-transformer";
import { IsArray, IsIn, IsOptional, IsString, MaxLength, MinLength } from "class-validator";
import type { Request } from "express";
import { Throttle } from "@nestjs/throttler";
import { type AuthUser, CurrentUser } from "../common/decorators/current-user.decorator";
import { Roles } from "../common/decorators/roles.decorator";
import { JwtAuthGuard } from "../common/guards/jwt-auth.guard";
import { OptionalJwtAuthGuard } from "../common/guards/optional-jwt-auth.guard";
import { RolesGuard } from "../common/guards/roles.guard";
import { PermissionsGuard } from "../rbac/permissions.guard";
import { RequirePermissions } from "../rbac/require-permissions.decorator";
import { BUG_SEVERITIES, BUG_STATUSES, BugReportsService } from "./bug-reports.service";

class CreateBugReportDto {
  @IsString() @MinLength(4) @MaxLength(200) title: string;
  @IsString() @MinLength(10) @MaxLength(5000) description: string;

  @IsOptional() @IsString() @MaxLength(3000) steps?: string;
  @IsOptional() @IsString() @MaxLength(1000) expected?: string;
  @IsOptional() @IsString() @MaxLength(1000) actual?: string;

  @IsOptional() @IsIn(BUG_SEVERITIES as unknown as string[]) severity?: string;
  @IsOptional() @IsString() @MaxLength(40) area?: string;

  // Auto-captured by the widget; all optional so a report is never blocked by
  // a browser that withholds one of them.
  @IsOptional() @IsString() @MaxLength(500) url?: string;
  @IsOptional() @IsString() @MaxLength(300) userAgent?: string;
  @IsOptional() @IsString() @MaxLength(40) viewport?: string;
  @IsOptional() @IsString() @MaxLength(40) appVersion?: string;
  @IsOptional() @IsArray() @Type(() => Object) consoleLog?: unknown[];
}

class UpdateBugReportDto {
  @IsOptional() @IsIn(BUG_STATUSES as unknown as string[]) status?: string;
  @IsOptional() @IsIn(BUG_SEVERITIES as unknown as string[]) severity?: string;
  @IsOptional() @IsString() @MaxLength(2000) resolution?: string;
  @IsOptional() @IsString() @MaxLength(40) duplicateOf?: string;
}

@ApiTags("bugs")
@Controller("bugs")
export class BugReportsController {
  constructor(private readonly bugs: BugReportsService) {}

  /**
   * File a report.
   *
   * Optional auth so a signed-out visitor who hits a bug on the way to signing
   * in can still tell us — that is exactly the report most worth having.
   * Rate limited because it is an unauthenticated write.
   */
  @UseGuards(OptionalJwtAuthGuard)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post()
  @ApiOperation({ summary: "Report a bug, with auto-captured page context" })
  create(@Body() dto: CreateBugReportDto, @CurrentUser("sub") userId: string | undefined) {
    return this.bugs.create({ ...dto, userId: userId ?? null });
  }

  /** The reporter's own reports and what happened to them. */
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Get("mine")
  mine(@CurrentUser("sub") userId: string) {
    return this.bugs.mine(userId);
  }

  // ── Admin triage ──

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles("admin")
  @RequirePermissions("support:read")
  @Get()
  list(@Query("status") status?: string, @Query("severity") severity?: string) {
    return this.bugs.list({ status, severity });
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles("admin")
  @RequirePermissions("support:read")
  @Get("stats")
  stats() {
    return this.bugs.stats();
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles("admin")
  @RequirePermissions("support:write")
  @Patch(":id")
  update(
    @Param("id") id: string,
    @Body() dto: UpdateBugReportDto,
    @CurrentUser() user: AuthUser,
    @Req() req: Request,
  ) {
    return this.bugs.update(id, dto, user, req.ip ?? null);
  }
}
