import { Module } from "@nestjs/common";
import { AuditModule } from "../audit/audit.module";
import { ExecutiveController } from "./executive.controller";
import { ExecutiveService } from "./executive.service";

// SettingsModule is @Global, so only AuditModule needs importing here.
@Module({
  imports: [AuditModule],
  controllers: [ExecutiveController],
  providers: [ExecutiveService],
})
export class ExecutiveModule {}
