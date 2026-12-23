import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
} from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import type { Request } from "express";
import { type AuthUser, CurrentUser } from "../common/decorators/current-user.decorator";
import { Roles } from "../common/decorators/roles.decorator";
import { JwtAuthGuard } from "../common/guards/jwt-auth.guard";
import { RolesGuard } from "../common/guards/roles.guard";
import { CreateRoleDto, CreateStaffDto, UpdateRoleDto, UpdateStaffDto } from "./dto";
import { PermissionsGuard } from "./permissions.guard";
import { RbacService } from "./rbac.service";
import { RequirePermissions } from "./require-permissions.decorator";
import { StaffService } from "./staff.service";

@ApiTags("rbac")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
@Roles("admin")
@Controller("rbac")
export class RbacController {
  constructor(
    private readonly rbac: RbacService,
    private readonly staff: StaffService,
  ) {}

  /**
   * What the signed-in user may do.
   *
   * Deliberately carries no `@RequirePermissions`: the admin shell calls it on
   * boot to decide which nav entries to render, and gating it behind a
   * permission would mean a staff member with a narrow role couldn't discover
   * what they *do* have.
   */
  @Get("me")
  @ApiOperation({ summary: "Permissions held by the current user" })
  async me(@CurrentUser() user: AuthUser) {
    const access = await this.rbac.accessFor(user.sub);
    return {
      isStaff: access.isStaff,
      roleKey: access.roleKey,
      // A legacy admin with no staff profile keeps unrestricted access, so the
      // nav must not filter itself down to nothing for them.
      unrestricted: !access.isStaff && user.role === "admin",
      mustChangePassword: access.mustChangePassword,
      suspended: access.suspended,
      permissions: [...access.permissions].sort(),
    };
  }

  // ── Permission catalogue & roles ──

  @Get("permissions")
  @RequirePermissions("staff:read")
  permissions() {
    return this.rbac.listCatalog();
  }

  @Get("roles")
  @RequirePermissions("staff:read")
  roles() {
    return this.rbac.listRoles();
  }

  @Post("roles")
  @RequirePermissions("roles:write")
  createRole(@Body() dto: CreateRoleDto, @CurrentUser() user: AuthUser, @Req() req: Request) {
    return this.staff.createRole(dto, user, ipOf(req));
  }

  @Patch("roles/:id")
  @RequirePermissions("roles:write")
  updateRole(
    @Param("id") id: string,
    @Body() dto: UpdateRoleDto,
    @CurrentUser() user: AuthUser,
    @Req() req: Request,
  ) {
    return this.staff.updateRole(id, dto, user, ipOf(req));
  }

  @Delete("roles/:id")
  @RequirePermissions("roles:write")
  deleteRole(@Param("id") id: string, @CurrentUser() user: AuthUser, @Req() req: Request) {
    return this.staff.deleteRole(id, user, ipOf(req));
  }

  // ── Staff accounts ──

  @Get("staff")
  @RequirePermissions("staff:read")
  listStaff() {
    return this.staff.list();
  }

  @Post("staff")
  @RequirePermissions("staff:write")
  @ApiOperation({ summary: "Provision an employee account; returns a one-time temporary password" })
  createStaff(@Body() dto: CreateStaffDto, @CurrentUser() user: AuthUser, @Req() req: Request) {
    return this.staff.createStaff(dto, user, ipOf(req));
  }

  @Patch("staff/:userId")
  @RequirePermissions("staff:write")
  updateStaff(
    @Param("userId") userId: string,
    @Body() dto: UpdateStaffDto,
    @CurrentUser() user: AuthUser,
    @Req() req: Request,
  ) {
    return this.staff.updateStaff(userId, dto, user, ipOf(req));
  }

  @Post("staff/:userId/reset-password")
  @RequirePermissions("staff:write")
  resetPassword(
    @Param("userId") userId: string,
    @CurrentUser() user: AuthUser,
    @Req() req: Request,
  ) {
    return this.staff.resetStaffPassword(userId, user, ipOf(req));
  }

  @Get("staff/:userId/sessions")
  @RequirePermissions("staff:read")
  sessions(@Param("userId") userId: string) {
    return this.staff.sessions(userId);
  }

  @Delete("staff/:userId")
  @RequirePermissions("staff:write")
  revokeStaff(
    @Param("userId") userId: string,
    @CurrentUser() user: AuthUser,
    @Req() req: Request,
  ) {
    return this.staff.revokeStaff(userId, user, ipOf(req));
  }
}

function ipOf(req: Request): string | null {
  return req.ip ?? null;
}
