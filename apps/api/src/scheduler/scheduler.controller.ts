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
import { Roles } from "../common/decorators/roles.decorator";
import { JwtAuthGuard } from "../common/guards/jwt-auth.guard";
import { RolesGuard } from "../common/guards/roles.guard";
import { CreateJobDto, UpdateJobDto } from "./dto";
import { SchedulerService } from "./scheduler.service";

@ApiTags("scheduler")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles("admin")
@Controller("scheduler")
export class SchedulerController {
  constructor(private readonly scheduler: SchedulerService) {}

  // ── Views (declared before ":id" to avoid param capture) ──
  @Get("calendar")
  calendar(@Query("from") from?: string, @Query("to") to?: string) {
    return this.scheduler.calendar(from, to);
  }

  @Get("timeline")
  timeline() {
    return this.scheduler.timeline();
  }

  // ── CRUD ──
  @Get()
  list(@Query("status") status?: string, @Query("kind") kind?: string) {
    return this.scheduler.list(status, kind);
  }

  @Post()
  create(@Body() dto: CreateJobDto) {
    return this.scheduler.create(dto);
  }

  @Patch(":id")
  update(@Param("id") id: string, @Body() dto: UpdateJobDto) {
    return this.scheduler.update(id, dto);
  }

  @Delete(":id")
  remove(@Param("id") id: string) {
    return this.scheduler.remove(id);
  }

  // ── Lifecycle actions ──
  @Post(":id/run")
  run(@Param("id") id: string) {
    return this.scheduler.run(id);
  }

  @Post(":id/cancel")
  cancel(@Param("id") id: string) {
    return this.scheduler.cancel(id);
  }
}
