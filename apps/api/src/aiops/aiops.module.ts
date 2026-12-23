import { Module } from "@nestjs/common";
import { APP_INTERCEPTOR } from "@nestjs/core";
import { AuditModule } from "../audit/audit.module";
import { RealtimeModule } from "../realtime/realtime.module";
import { ThreatModule } from "../threat/threat.module";
import { AgentsService } from "./agents.service";
import { AiopsController } from "./aiops.controller";
import { BugReportsController } from "./bug-reports.controller";
import { BugReportsService } from "./bug-reports.service";
import { LogService } from "./log.service";
import { MetricsInterceptor } from "./metrics.interceptor";
import { MetricsService } from "./metrics.service";
import { SystemService } from "./system.service";

// Self-contained AI Operations Center. Wire into AppModule by importing this.
// MetricsService is exported so main.ts can `app.get(MetricsService)` and mount
// the Prometheus endpoint at /metrics. The MetricsInterceptor is registered as a
// global APP_INTERCEPTOR (applies app-wide even from this feature module) so HTTP
// request/error counters are populated for every route.
@Module({
  imports: [RealtimeModule, ThreatModule, AuditModule],
  controllers: [AiopsController, BugReportsController],
  providers: [
    AgentsService,
    BugReportsService,
    MetricsService,
    SystemService,
    LogService,
    MetricsInterceptor,
    { provide: APP_INTERCEPTOR, useClass: MetricsInterceptor },
  ],
  exports: [MetricsService, AgentsService, LogService],
})
export class AiopsModule {}
