import { Body, Controller, Get, Param, Post, Query, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { Roles } from "../common/decorators/roles.decorator";
import { JwtAuthGuard } from "../common/guards/jwt-auth.guard";
import { RolesGuard } from "../common/guards/roles.guard";
import { DefenseService } from "./defense.service";
import { BlockIpDto, EmergencyDto, EventQueryDto, ThreatLevelDto } from "./dto";
import { ThreatService } from "./threat.service";
import { PermissionsGuard } from "../rbac/permissions.guard";
import { RequirePermissions } from "../rbac/require-permissions.decorator";

// Admin SOC command surface. Everything here is admin-guarded.
@ApiTags("threat")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
@Roles("admin")
@RequirePermissions("security:read")
@Controller("threat")
export class ThreatController {
  constructor(
    private readonly threat: ThreatService,
    private readonly defense: DefenseService,
  ) {}

  @Get("overview")
  overview() {
    return this.threat.getOverview();
  }

  @Get("events")
  events(@Query() q: EventQueryDto) {
    return this.threat.listEvents(q.take ?? 100, q.kind, q.level);
  }

  @Get("incidents")
  incidents(@Query("status") status?: string) {
    return this.threat.listIncidents(50, status);
  }

  @Get("blocked")
  blocked() {
    return this.defense.listBlocked();
  }

  @Post("block")
  block(@Body() dto: BlockIpDto) {
    return this.threat.manualBlock(dto.ip, dto.reason);
  }

  @Post("unblock")
  unblock(@Body() dto: BlockIpDto) {
    return this.threat.manualUnblock(dto.ip);
  }

  @Post("emergency")
  emergency(@Body() dto: EmergencyDto) {
    return this.threat.setEmergency(dto.on, dto.note);
  }

  @Post("level")
  level(@Body() dto: ThreatLevelDto) {
    return this.threat.setLevel(dto.level, dto.note);
  }

  @Post("incidents/:id/resolve")
  resolve(@Param("id") id: string) {
    return this.threat.resolveIncident(id);
  }

  // SAFE admin-only demo hook — fires a synthetic signal so the SOC dashboard
  // can be exercised without a real attack.
  @Post("simulate")
  simulate(@Body() body: { kind?: string }) {
    return this.threat.ingest({ kind: body?.kind ?? "sqli", ip: "203.0.113.66", path: "/simulated", detail: { simulated: true } });
  }
}
