import { Global, Module } from "@nestjs/common";
import { AuditService } from "./audit.service";

/** Global so any module can record privileged mutations without an explicit import. */
@Global()
@Module({
  providers: [AuditService],
  exports: [AuditService],
})
export class AuditModule {}
