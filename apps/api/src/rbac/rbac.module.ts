import { Global, Module } from "@nestjs/common";
import { SecurityModule } from "../security/security.module";
import { PermissionsGuard } from "./permissions.guard";
import { RbacController } from "./rbac.controller";
import { RbacService } from "./rbac.service";
import { StaffService } from "./staff.service";

/**
 * Global so any module can hang `@RequirePermissions` on a route without
 * importing this one — the guard needs `RbacService` injectable everywhere.
 */
@Global()
@Module({
  imports: [SecurityModule],
  controllers: [RbacController],
  providers: [RbacService, StaffService, PermissionsGuard],
  exports: [RbacService, StaffService, PermissionsGuard],
})
export class RbacModule {}
