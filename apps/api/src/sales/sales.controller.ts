import { Body, Controller, Delete, Get, Param, Patch, Post, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { Roles } from "../common/decorators/roles.decorator";
import { JwtAuthGuard } from "../common/guards/jwt-auth.guard";
import { RolesGuard } from "../common/guards/roles.guard";
import { CreateSaleDto, SaleStatusDto, UpdateSaleDto } from "./dto";
import { SalesService } from "./sales.service";
import { PermissionsGuard } from "../rbac/permissions.guard";
import { RequirePermissions } from "../rbac/require-permissions.decorator";

@ApiTags("sales")
@Controller("sales")
export class SalesController {
  constructor(private readonly sales: SalesService) {}

  // ── Public — storefront ──
  @Get("active")
  active() {
    return this.sales.active();
  }

  @Get(":slug")
  bySlug(@Param("slug") slug: string) {
    return this.sales.bySlug(slug);
  }

  // ── Admin ──
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles("admin")
  @RequirePermissions("marketing:read")
  @Get()
  list() {
    return this.sales.list();
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles("admin")
  @RequirePermissions("marketing:write")
  @Post()
  create(@Body() dto: CreateSaleDto) {
    return this.sales.create(dto);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles("admin")
  @RequirePermissions("marketing:write")
  @Patch(":id")
  update(@Param("id") id: string, @Body() dto: UpdateSaleDto) {
    return this.sales.update(id, dto);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles("admin")
  @RequirePermissions("marketing:write")
  @Delete(":id")
  remove(@Param("id") id: string) {
    return this.sales.remove(id);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles("admin")
  @RequirePermissions("marketing:write")
  @Post(":id/status")
  setStatus(@Param("id") id: string, @Body() dto: SaleStatusDto) {
    return this.sales.setStatus(id, dto.status);
  }
}
