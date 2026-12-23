import { Body, Controller, Get, Post, Query, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { Roles } from "../common/decorators/roles.decorator";
import { JwtAuthGuard } from "../common/guards/jwt-auth.guard";
import { RolesGuard } from "../common/guards/roles.guard";
import { AiosService } from "./aios.service";
import { CreateInsightDto, RunModuleDto } from "./dto";
import { PermissionsGuard } from "../rbac/permissions.guard";
import { RequirePermissions } from "../rbac/require-permissions.decorator";

// AI Commerce Operating System — all routes admin-only.
@ApiTags("ai-os")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
@Roles("admin")
@RequirePermissions("settings:read")
@Controller("ai-os")
export class AiosController {
  constructor(private readonly aios: AiosService) {}

  // The 18 AI managers, enriched with live status/runs/metric.
  @Get("modules")
  modules() {
    return this.aios.modules();
  }

  // Stored insights (optionally per-module), or synthesized when empty.
  @Get("insights")
  insights(@Query("module") module?: string) {
    return this.aios.insights(module);
  }

  // Run a module → persist an AiJob and return it.
  @Post("run")
  run(@Body() dto: RunModuleDto) {
    return this.aios.run(dto);
  }

  // Recent jobs (optionally per-module), newest first, take 50.
  @Get("jobs")
  jobs(@Query("module") module?: string) {
    return this.aios.jobs(module);
  }

  // Pin a custom insight.
  @Post("insights")
  createInsight(@Body() dto: CreateInsightDto) {
    return this.aios.createInsight(dto);
  }
}
