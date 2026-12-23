import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import type { Request } from "express";
import { type AuthUser, CurrentUser } from "../common/decorators/current-user.decorator";
import { Roles } from "../common/decorators/roles.decorator";
import { JwtAuthGuard } from "../common/guards/jwt-auth.guard";
import { RolesGuard } from "../common/guards/roles.guard";
import { CmsService } from "./cms.service";
import {
  CreateAdDto,
  CreateBannerDto,
  ModerateReviewDto,
  SetFlagDto,
  UpdateAdDto,
  UpdateBannerDto,
  UpsertFlagDto,
} from "./dto";
import { PermissionsGuard } from "../rbac/permissions.guard";
import { RequirePermissions } from "../rbac/require-permissions.decorator";

@ApiTags("cms")
@Controller("cms")
export class CmsController {
  constructor(private readonly cms: CmsService) {}

  // ── Public — consumed by the storefront ──
  @Get("ads")
  ads(@Query("placement") placement?: string, @Query("active") active?: string) {
    return this.cms.listAds(placement, active === "1" || active === "true");
  }

  @Get("banners")
  banners(@Query("placement") placement?: string, @Query("active") active?: string) {
    return this.cms.listBanners(placement, active === "1" || active === "true");
  }

  @Get("flags")
  flags() {
    return this.cms.listFlags();
  }

  // ── Ads (admin) ──
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles("admin")
  @RequirePermissions("marketing:write")
  @Post("ads")
  createAd(@Body() dto: CreateAdDto) {
    return this.cms.createAd(dto);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles("admin")
  @RequirePermissions("marketing:write")
  @Patch("ads/:id")
  updateAd(@Param("id") id: string, @Body() dto: UpdateAdDto) {
    return this.cms.updateAd(id, dto);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles("admin")
  @RequirePermissions("marketing:write")
  @Delete("ads/:id")
  deleteAd(@Param("id") id: string) {
    return this.cms.deleteAd(id);
  }

  // ── Banners (admin) ──
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles("admin")
  @RequirePermissions("marketing:write")
  @Post("banners")
  createBanner(@Body() dto: CreateBannerDto, @CurrentUser() user: AuthUser) {
    return this.cms.createBanner(dto, user);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles("admin")
  @RequirePermissions("marketing:write")
  @Patch("banners/:id")
  updateBanner(@Param("id") id: string, @Body() dto: UpdateBannerDto) {
    return this.cms.updateBanner(id, dto);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles("admin")
  @RequirePermissions("marketing:write")
  @Delete("banners/:id")
  deleteBanner(@Param("id") id: string, @CurrentUser() user: AuthUser) {
    return this.cms.deleteBanner(id, user);
  }

  // ── Feature flags (admin) ──
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles("admin")
  @RequirePermissions("marketing:write")
  @Post("flags")
  upsertFlag(@Body() dto: UpsertFlagDto) {
    return this.cms.upsertFlag(dto);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles("admin")
  @RequirePermissions("marketing:write")
  @Patch("flags/:id")
  setFlag(@Param("id") id: string, @Body() dto: SetFlagDto) {
    return this.cms.setFlag(id, dto.enabled);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles("admin")
  @RequirePermissions("marketing:write")
  @Delete("flags/:id")
  deleteFlag(@Param("id") id: string) {
    return this.cms.deleteFlag(id);
  }

  // ── Moderation (admin) ──
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles("admin")
  @RequirePermissions("marketing:read")
  @Get("moderation/reviews")
  moderationReviews(@Query("filter") filter?: "pending" | "flagged" | "all") {
    return this.cms.moderationReviews(filter ?? "pending");
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles("admin")
  @RequirePermissions("marketing:read")
  @Get("moderation/stats")
  moderationStats() {
    return this.cms.moderationStats();
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles("admin")
  @RequirePermissions("marketing:write")
  @Patch("moderation/reviews/:id")
  moderateReview(
    @Param("id") id: string,
    @Body() dto: ModerateReviewDto,
    @CurrentUser() user: AuthUser,
    @Req() req: Request,
  ) {
    return this.cms.moderateReview(id, dto.status, user, req.ip);
  }

  // ── Audit log (admin) ──
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles("admin")
  @RequirePermissions("marketing:read")
  @Get("audit")
  audit(@Query("entity") entity?: string, @Query("limit") limit?: string) {
    return this.cms.listAudit(entity, limit ? Number(limit) : undefined);
  }

  // ── Master control center (admin) ──
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles("admin")
  @RequirePermissions("marketing:read")
  @Get("control-center")
  controlCenter() {
    return this.cms.controlCenter();
  }
}
