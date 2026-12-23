import { Body, Controller, Get, Param, Post, Query, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { Roles } from "../common/decorators/roles.decorator";
import { JwtAuthGuard } from "../common/guards/jwt-auth.guard";
import { RolesGuard } from "../common/guards/roles.guard";
import { AgentsService } from "./agents.service";
import { FrontendErrorDto, LogQueryDto, SeriesQueryDto } from "./dto";
import { PermissionsGuard } from "../rbac/permissions.guard";
import { RequirePermissions } from "../rbac/require-permissions.decorator";

// AI Operations Center surface. Reads are admin-guarded; the fe-error ingest is
// public so storefront/admin error boundaries can report without auth.
@ApiTags("aiops")
@Controller("aiops")
export class AiopsController {
  constructor(private readonly agents: AgentsService) {}

  @Get("agents")
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles("admin")
  @RequirePermissions("security:read")
  agentsList() {
    return this.agents.getAgents();
  }

  @Get("system")
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles("admin")
  @RequirePermissions("security:read")
  system() {
    return this.agents.getSystem();
  }

  @Get("agents/:key/history")
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles("admin")
  @RequirePermissions("security:read")
  history(@Param("key") key: string) {
    return this.agents.getHistory(key);
  }

  @Get("series")
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles("admin")
  @RequirePermissions("security:read")
  series(@Query() q: SeriesQueryDto) {
    return this.agents.getSeries(q.agent, q.take ?? 60);
  }

  @Get("logs")
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles("admin")
  @RequirePermissions("security:read")
  logs(@Query() q: LogQueryDto) {
    return this.agents.logs_(q.take ?? 100, q.level);
  }

  // Public ingest — no auth. Validated lightweight body.
  @Post("fe-error")
  feError(@Body() dto: FrontendErrorDto) {
    return this.agents.recordFrontendError(dto);
  }
}
