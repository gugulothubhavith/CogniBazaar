import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { type AuthUser, CurrentUser } from "../common/decorators/current-user.decorator";
import { Roles } from "../common/decorators/roles.decorator";
import { JwtAuthGuard } from "../common/guards/jwt-auth.guard";
import { RolesGuard } from "../common/guards/roles.guard";
import { CampaignsService } from "./campaigns.service";
import {
  CreateCampaignDto,
  CreateVariantDto,
  RejectCampaignDto,
  ScheduleCampaignDto,
  TrackCampaignDto,
  UpdateCampaignDto,
  UpdateVariantDto,
} from "./dto";
import { PermissionsGuard } from "../rbac/permissions.guard";
import { RequirePermissions } from "../rbac/require-permissions.decorator";

@ApiTags("campaigns")
@Controller("campaigns")
export class CampaignsController {
  constructor(private readonly campaigns: CampaignsService) {}

  // ── Public — live banners + tracking beacon ──
  @Get("active")
  active(
    @Query("placement") placement?: string,
    @Query("device") device?: string,
    @Query("region") region?: string,
  ) {
    return this.campaigns.active(placement, device, region);
  }

  @Post(":id/track")
  track(@Param("id") id: string, @Body() dto: TrackCampaignDto) {
    return this.campaigns.track(id, dto);
  }

  // ── Admin — variant routes (declared before ":id" to avoid capture) ──
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles("admin")
  @RequirePermissions("marketing:write")
  @Patch("variants/:variantId")
  updateVariant(@Param("variantId") variantId: string, @Body() dto: UpdateVariantDto) {
    return this.campaigns.update_variant(variantId, dto);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles("admin")
  @RequirePermissions("marketing:write")
  @Delete("variants/:variantId")
  removeVariant(@Param("variantId") variantId: string) {
    return this.campaigns.remove_variant(variantId);
  }

  // ── Admin — CRUD ──
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles("admin")
  @RequirePermissions("marketing:read")
  @Get()
  list(@Query("type") type?: string, @Query("status") status?: string) {
    return this.campaigns.list(type, status);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles("admin")
  @RequirePermissions("marketing:read")
  @Get(":id")
  get(@Param("id") id: string) {
    return this.campaigns.get(id);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles("admin")
  @RequirePermissions("marketing:write")
  @Post()
  create(@Body() dto: CreateCampaignDto) {
    return this.campaigns.create(dto);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles("admin")
  @RequirePermissions("marketing:write")
  @Patch(":id")
  update(@Param("id") id: string, @Body() dto: UpdateCampaignDto) {
    return this.campaigns.update(id, dto);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles("admin")
  @RequirePermissions("marketing:write")
  @Delete(":id")
  remove(@Param("id") id: string) {
    return this.campaigns.remove(id);
  }

  // ── Admin — lifecycle actions ──
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles("admin")
  @RequirePermissions("marketing:write")
  @Post(":id/duplicate")
  duplicate(@Param("id") id: string) {
    return this.campaigns.duplicate(id);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles("admin")
  @RequirePermissions("marketing:write")
  @Post(":id/pause")
  pause(@Param("id") id: string) {
    return this.campaigns.pause(id);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles("admin")
  @RequirePermissions("marketing:write")
  @Post(":id/resume")
  resume(@Param("id") id: string) {
    return this.campaigns.resume(id);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles("admin")
  @RequirePermissions("marketing:write")
  @Post(":id/archive")
  archive(@Param("id") id: string) {
    return this.campaigns.archive(id);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles("admin")
  @RequirePermissions("marketing:write")
  @Post(":id/approve")
  approve(@Param("id") id: string, @CurrentUser() user: AuthUser) {
    return this.campaigns.approve(id, user?.email);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles("admin")
  @RequirePermissions("marketing:write")
  @Post(":id/reject")
  reject(@Param("id") id: string, @Body() dto: RejectCampaignDto) {
    return this.campaigns.reject(id, dto.reason);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles("admin")
  @RequirePermissions("marketing:write")
  @Post(":id/schedule")
  schedule(@Param("id") id: string, @Body() dto: ScheduleCampaignDto) {
    return this.campaigns.schedule(id, dto);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles("admin")
  @RequirePermissions("marketing:read")
  @Get(":id/analytics")
  analytics(@Param("id") id: string) {
    return this.campaigns.analytics(id);
  }

  // ── Admin — create variant on a campaign ──
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles("admin")
  @RequirePermissions("marketing:write")
  @Post(":id/variants")
  createVariant(@Param("id") id: string, @Body() dto: CreateVariantDto) {
    return this.campaigns.create_variant(id, dto);
  }
}
