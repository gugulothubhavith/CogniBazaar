import { Body, Controller, Delete, Get, Param, Patch, Post, Query, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { Roles } from "../common/decorators/roles.decorator";
import { JwtAuthGuard } from "../common/guards/jwt-auth.guard";
import { RolesGuard } from "../common/guards/roles.guard";
import { DiscountsService } from "./discounts.service";
import { CreateDiscountDto, UpdateDiscountDto } from "./dto";
import { PermissionsGuard } from "../rbac/permissions.guard";
import { RequirePermissions } from "../rbac/require-permissions.decorator";

@ApiTags("discounts")
@Controller("discounts")
export class DiscountsController {
  constructor(private readonly discounts: DiscountsService) {}

  // ── Public — pricing engine ──
  @Get("resolve")
  resolve(
    @Query("categorySlug") categorySlug?: string,
    @Query("brand") brand?: string,
    @Query("sellerId") sellerId?: string,
    @Query("productId") productId?: string,
    @Query("price") price?: string,
    @Query("qty") qty?: string,
  ) {
    return this.discounts.resolve({
      categorySlug,
      brand,
      sellerId,
      productId,
      price: Number(price) || 0,
      qty: Number(qty) || 1,
    });
  }

  // ── Admin ──
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles("admin")
  @RequirePermissions("coupons:read")
  @Get()
  list(@Query("scope") scope?: string) {
    return this.discounts.list(scope);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles("admin")
  @RequirePermissions("coupons:write")
  @Post()
  create(@Body() dto: CreateDiscountDto) {
    return this.discounts.create(dto);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles("admin")
  @RequirePermissions("coupons:write")
  @Patch(":id")
  update(@Param("id") id: string, @Body() dto: UpdateDiscountDto) {
    return this.discounts.update(id, dto);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles("admin")
  @RequirePermissions("coupons:write")
  @Delete(":id")
  remove(@Param("id") id: string) {
    return this.discounts.remove(id);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles("admin")
  @RequirePermissions("coupons:write")
  @Post(":id/toggle")
  toggle(@Param("id") id: string) {
    return this.discounts.toggle(id);
  }
}
