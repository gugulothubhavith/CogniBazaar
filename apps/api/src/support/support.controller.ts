import { Body, Controller, Get, Param, Patch, Post, Query, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import { type AuthUser, CurrentUser } from "../common/decorators/current-user.decorator";
import { Roles } from "../common/decorators/roles.decorator";
import { JwtAuthGuard } from "../common/guards/jwt-auth.guard";
import { RolesGuard } from "../common/guards/roles.guard";
import {
  ComplaintMessageDto,
  ComplaintStatusDto,
  CreateComplaintDto,
  EscalateComplaintDto,
  UpdateComplaintDto,
} from "./dto";
import { SupportService } from "./support.service";
import { PermissionsGuard } from "../rbac/permissions.guard";
import { RequirePermissions } from "../rbac/require-permissions.decorator";

@ApiTags("support")
@ApiBearerAuth()
@Controller("support")
export class SupportController {
  constructor(private readonly support: SupportService) {}

  // ── Invoices ──
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @Get("invoices/mine")
  myInvoices(@CurrentUser() user: AuthUser) {
    return this.support.listMyInvoices(user.sub);
  }

  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @Get("invoices/order/:orderId")
  invoiceForOrder(@Param("orderId") orderId: string, @CurrentUser() user: AuthUser) {
    return this.support.invoiceForOrder(orderId, user);
  }

  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles("admin")
  @RequirePermissions("support:read")
  @Get("invoices")
  invoices() {
    return this.support.listInvoices();
  }

  // ── Complaints ──
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @Post("complaints")
  createComplaint(@Body() dto: CreateComplaintDto, @CurrentUser() user: AuthUser) {
    return this.support.createComplaint(user.sub, dto);
  }

  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @Get("complaints/mine")
  myComplaints(@CurrentUser() user: AuthUser) {
    return this.support.listMyComplaints(user.sub);
  }

  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles("admin")
  @RequirePermissions("support:read")
  @Get("complaints/stats")
  complaintStats() {
    return this.support.complaintStats();
  }

  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles("admin")
  @RequirePermissions("support:read")
  @Get("complaints")
  complaints(
    @Query("status") status?: string,
    @Query("priority") priority?: string,
    @Query("scope") scope?: string,
    @Query("productId") productId?: string,
  ) {
    return this.support.listComplaints(status, priority, scope, productId);
  }

  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles("admin")
  @RequirePermissions("support:write")
  @Patch("complaints/:id")
  updateComplaint(
    @Param("id") id: string,
    @Body() dto: UpdateComplaintDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.support.updateComplaint(id, dto, user);
  }

  // ── Complaint triangle: customer ⇄ seller ⇄ platform ───────────────────────
  // These are gated by party membership inside the service, not by role: a
  // customer, the seller they bought from, and staff all legitimately act on
  // the same complaint, and only the service knows which of those the caller is.

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Get("complaints/:id/thread")
  @ApiOperation({ summary: "Full conversation, filtered to what the viewer may see" })
  thread(@Param("id") id: string, @CurrentUser() user: AuthUser) {
    return this.support.thread(id, user);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Post("complaints/:id/messages")
  reply(
    @Param("id") id: string,
    @Body() dto: ComplaintMessageDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.support.addMessage(id, dto.body, user, { internal: dto.internal });
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Post("complaints/:id/escalate")
  @ApiOperation({ summary: "Hand a seller complaint to the platform" })
  escalate(
    @Param("id") id: string,
    @Body() dto: EscalateComplaintDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.support.escalate(id, dto.reason ?? "", user);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Post("complaints/:id/status")
  @ApiOperation({ summary: "Advance, resolve, close or reopen a complaint" })
  setComplaintStatus(
    @Param("id") id: string,
    @Body() dto: ComplaintStatusDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.support.setStatus(id, dto.status, user, dto.note);
  }

  /** The seller portal's own queue. */
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles("seller", "admin")
  @Get("complaints/seller/mine")
  sellerComplaints(@CurrentUser("sub") userId: string, @Query("status") status?: string) {
    return this.support.listForSeller(userId, status);
  }
}
