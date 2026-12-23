import { Module } from "@nestjs/common";
import { AuditModule } from "../audit/audit.module";
import { DbadminController } from "./dbadmin.controller";
import { DbadminService } from "./dbadmin.service";
import { TableBrowserService } from "./table-browser.service";

@Module({
  imports: [AuditModule],
  controllers: [DbadminController],
  providers: [DbadminService, TableBrowserService],
})
export class DbadminModule {}
