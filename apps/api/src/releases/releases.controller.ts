import { Body, Controller, Delete, Get, Param, Patch, Post, Query, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { Roles } from "../common/decorators/roles.decorator";
import { JwtAuthGuard } from "../common/guards/jwt-auth.guard";
import { RolesGuard } from "../common/guards/roles.guard";
import { CreateReleaseDto, UpdateReleaseDto } from "./dto";
import { ReleasesService } from "./releases.service";
import { PermissionsGuard } from "../rbac/permissions.guard";
import { RequirePermissions } from "../rbac/require-permissions.decorator";

@ApiTags("releases")
@Controller("releases")
export class ReleasesController {
  constructor(private readonly releases: ReleasesService) {}

  // Public — desktop/mobile clients check for updates
  @Get()
  list(@Query("platform") platform?: string) {
    return this.releases.list(platform);
  }

  @Get("latest/:platform")
  latest(@Param("platform") platform: string) {
    return this.releases.latest(platform);
  }

  // Admin-only
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles("admin")
  @RequirePermissions("settings:write")
  @Post()
  create(@Body() dto: CreateReleaseDto) {
    return this.releases.create(dto);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles("admin")
  @RequirePermissions("settings:write")
  @Patch(":id")
  update(@Param("id") id: string, @Body() dto: UpdateReleaseDto) {
    return this.releases.update(id, dto);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles("admin")
  @RequirePermissions("settings:write")
  @Delete(":id")
  remove(@Param("id") id: string) {
    return this.releases.remove(id);
  }
}
