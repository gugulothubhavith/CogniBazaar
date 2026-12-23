import { Body, Controller, Get, Param, Patch, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { type AuthUser, CurrentUser } from "../common/decorators/current-user.decorator";
import { Roles } from "../common/decorators/roles.decorator";
import { JwtAuthGuard } from "../common/guards/jwt-auth.guard";
import { RolesGuard } from "../common/guards/roles.guard";
import { UpdateSettingDto } from "./dto";
import { SettingsService } from "./settings.service";
import { PermissionsGuard } from "../rbac/permissions.guard";
import { RequirePermissions } from "../rbac/require-permissions.decorator";

@ApiTags("settings")
@Controller("settings")
export class SettingsController {
  constructor(private readonly settings: SettingsService) {}

  // ── Public — storefront/admin clients read fee + master toggles ──
  @Get("public")
  publicSettings() {
    return this.settings.publicSettings();
  }

  /**
   * The company identity registry, for the storefront footer, legal pages and
   * help centre. Deliberately public: every field here is information a
   * marketplace is legally required to publish (registered entity, tax
   * identifiers, grievance officer, support contacts).
   */
  @Get("company")
  company() {
    return this.settings.companyProfile();
  }

  // ── Admin ──
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles("admin")
  @RequirePermissions("settings:read")
  @Get()
  all() {
    return this.settings.all();
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles("admin")
  @RequirePermissions("settings:write")
  @Patch(":key")
  update(@Param("key") key: string, @Body() dto: UpdateSettingDto, @CurrentUser() user: AuthUser) {
    return this.settings.set(key, dto.value, user);
  }
}
