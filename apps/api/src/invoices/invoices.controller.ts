import { Controller, Get, Param, Query, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { Roles } from "../common/decorators/roles.decorator";
import { JwtAuthGuard } from "../common/guards/jwt-auth.guard";
import { RolesGuard } from "../common/guards/roles.guard";
import { InvoiceQueryDto } from "./dto";
import { InvoicesService } from "./invoices.service";
import { PermissionsGuard } from "../rbac/permissions.guard";
import { RequirePermissions } from "../rbac/require-permissions.decorator";

@ApiTags("invoices")
@Controller("invoices")
export class InvoicesController {
  constructor(private readonly invoices: InvoicesService) {}

  // ── Admin ──
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles("admin")
  @RequirePermissions("finance:read")
  @Get()
  list(@Query() q: InvoiceQueryDto) {
    return this.invoices.list(q.status, q.take);
  }

  // Rich invoice document (line items, parties, tax, barcode + QR payloads).
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles("admin")
  @RequirePermissions("finance:read")
  @Get(":id/full")
  full(@Param("id") id: string) {
    return this.invoices.full(id);
  }

  // Self-contained printable HTML invoice.
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles("admin")
  @RequirePermissions("finance:read")
  @Get(":id/html")
  html(@Param("id") id: string) {
    return this.invoices.html(id);
  }
}
