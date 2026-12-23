import { Body, Controller, Delete, Get, Param, Post, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { type AuthUser, CurrentUser } from "../common/decorators/current-user.decorator";
import { Roles } from "../common/decorators/roles.decorator";
import { JwtAuthGuard } from "../common/guards/jwt-auth.guard";
import { RolesGuard } from "../common/guards/roles.guard";
import { AlertsService } from "./alerts.service";
import { CreateAlertDto } from "./dto";
import { PermissionsGuard } from "../rbac/permissions.guard";
import { RequirePermissions } from "../rbac/require-permissions.decorator";

@ApiTags("alerts")
@ApiBearerAuth()
@Controller("alerts")
export class AlertsController {
  constructor(private readonly alerts: AlertsService) {}

  // ── Signed-in user: manage their own price alerts ──
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @Post()
  create(@Body() dto: CreateAlertDto, @CurrentUser() user: AuthUser) {
    return this.alerts.create(user.sub, dto);
  }

  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @Get("mine")
  mine(@CurrentUser() user: AuthUser) {
    return this.alerts.listMine(user.sub);
  }

  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @Delete(":id")
  cancel(@Param("id") id: string, @CurrentUser() user: AuthUser) {
    return this.alerts.cancel(id, user.sub);
  }

  // ── Admin/cron: scan + fire due alerts (also runnable from an admin button) ──
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles("admin")
  @RequirePermissions("support:write")
  @Post("check")
  check() {
    return this.alerts.check();
  }
}
