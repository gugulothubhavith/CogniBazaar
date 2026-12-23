import { Body, Controller, Get, Param, Patch, Post, Query, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { type AuthUser, CurrentUser } from "../common/decorators/current-user.decorator";
import { Roles } from "../common/decorators/roles.decorator";
import { JwtAuthGuard } from "../common/guards/jwt-auth.guard";
import { RolesGuard } from "../common/guards/roles.guard";
import {
  AdminUpdateSellerDto,
  AiDescribeDto,
  AiPriceDto,
  AiSeoDto,
  ChatToggleDto,
  ComplaintReplyDto,
  OrderQueryDto,
  RejectOrderDto,
  SellerMessageDto,
  SellerOrderStatusDto,
  SellerQueryDto,
  SellerStatusDto,
  UpdateMySellerDto,
} from "./dto";
import { SellersService } from "./sellers.service";
import { PermissionsGuard } from "../rbac/permissions.guard";
import { RequirePermissions } from "../rbac/require-permissions.decorator";

@ApiTags("sellers")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
@Controller("sellers")
export class SellersController {
  constructor(private readonly sellers: SellersService) {}

  // ── AI tools (seller OR admin) — keep static paths ahead of :id routes ──
  @Post("ai/describe")
  @RequirePermissions("products:write")
  @Roles("seller", "admin")
  aiDescribe(@Body() dto: AiDescribeDto, @CurrentUser() user: AuthUser) {
    return this.sellers.aiDescribe(dto, user);
  }

  @Post("ai/seo")
  @RequirePermissions("products:write")
  @Roles("seller", "admin")
  aiSeo(@Body() dto: AiSeoDto, @CurrentUser() user: AuthUser) {
    return this.sellers.aiSeo(dto, user);
  }

  @Post("ai/price")
  @RequirePermissions("products:write")
  @Roles("seller", "admin")
  aiPrice(@Body() dto: AiPriceDto, @CurrentUser() user: AuthUser) {
    return this.sellers.aiPrice(dto, user);
  }

  // ── Seller self-service ──
  @Get("me")
  @Roles("seller")
  me(@CurrentUser() user: AuthUser) {
    return this.sellers.me(user.sub);
  }

  @Patch("me")
  @Roles("seller")
  updateMe(@CurrentUser() user: AuthUser, @Body() dto: UpdateMySellerDto) {
    return this.sellers.updateMe(user.sub, dto);
  }

  @Get("me/dashboard")
  @Roles("seller")
  myDashboard(@CurrentUser() user: AuthUser) {
    return this.sellers.myDashboard(user.sub);
  }

  @Get("me/orders")
  @Roles("seller")
  myOrders(@CurrentUser() user: AuthUser, @Query() q: OrderQueryDto) {
    return this.sellers.myOrders(user.sub, q.status);
  }

  @Post("me/orders/:id/accept")
  @Roles("seller")
  acceptOrder(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.sellers.acceptOrder(user.sub, id);
  }

  @Post("me/orders/:id/reject")
  @Roles("seller")
  rejectOrder(
    @CurrentUser() user: AuthUser,
    @Param("id") id: string,
    @Body() dto: RejectOrderDto,
  ) {
    return this.sellers.rejectOrder(user.sub, id, dto.reason);
  }

  // Seller fulfilment: packed → shipped → out_for_delivery (delivered = admin).
  @Post("me/orders/:id/status")
  @Roles("seller")
  setMyOrderStatus(
    @CurrentUser() user: AuthUser,
    @Param("id") id: string,
    @Body() dto: SellerOrderStatusDto,
  ) {
    return this.sellers.setMyOrderStatus(user.sub, id, dto.status);
  }

  // Printable documents (AWB, shipping label, packing invoice) for one order.
  @Get("me/orders/:id/documents")
  @Roles("seller")
  myOrderDocuments(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.sellers.myOrderDocuments(user.sub, id);
  }

  // Heal orders accepted before auto-generation existed (or where it failed).
  @Post("me/orders/:id/documents/regenerate")
  @Roles("seller")
  regenerateMyOrderDocuments(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.sellers.regenerateMyOrderDocuments(user.sub, id);
  }

  @Get("me/documents")
  @Roles("seller")
  myDocuments(@CurrentUser() user: AuthUser) {
    return this.sellers.myDocuments(user.sub);
  }

  @Get("me/complaints")
  @Roles("seller")
  myComplaints(@CurrentUser() user: AuthUser) {
    return this.sellers.myComplaints(user.sub);
  }

  @Post("me/complaints/:id/reply")
  @Roles("seller")
  replyComplaint(
    @CurrentUser() user: AuthUser,
    @Param("id") id: string,
    @Body() dto: ComplaintReplyDto,
  ) {
    return this.sellers.replyComplaint(user.sub, id, dto.message);
  }

  // Seller's message thread with admin (read + reply when chat is enabled)
  @Get("me/messages")
  @Roles("seller")
  myMessages(@CurrentUser() user: AuthUser) {
    return this.sellers.myMessages(user.sub);
  }

  @Post("me/messages")
  @Roles("seller")
  sendMyMessage(@CurrentUser() user: AuthUser, @Body() dto: SellerMessageDto) {
    return this.sellers.mySend(user.sub, dto.body);
  }

  // ── Admin ──

  // Global "let all sellers reply" switch (static path — before admin/:id).
  @Get("admin/chat/global")
  @Roles("admin")
  @RequirePermissions("sellers:read")
  getGlobalChat() {
    return this.sellers.getGlobalChat();
  }

  @Post("admin/chat/global")
  @Roles("admin")
  @RequirePermissions("sellers:write")
  setGlobalChat(@Body() dto: ChatToggleDto) {
    return this.sellers.setGlobalChat(dto.enabled);
  }
  @Get("admin")
  @Roles("admin")
  @RequirePermissions("sellers:read")
  listForAdmin(@Query() q: SellerQueryDto) {
    return this.sellers.listForAdmin(q.status);
  }

  @Get("admin/pending/count")
  @Roles("admin")
  @RequirePermissions("sellers:read")
  pendingCount() {
    return this.sellers.pendingCount();
  }

  @Get("admin/:id")
  @Roles("admin")
  @RequirePermissions("sellers:read")
  getForAdmin(@Param("id") id: string) {
    return this.sellers.getForAdmin(id);
  }

  @Patch("admin/:id")
  @Roles("admin")
  @RequirePermissions("sellers:write")
  adminUpdate(@Param("id") id: string, @Body() dto: AdminUpdateSellerDto) {
    return this.sellers.adminUpdate(id, dto);
  }

  // Approving or suspending a seller decides whether a business can trade on
  // the marketplace at all, so it carries its own permission rather than
  // riding on the general sellers:write used for profile edits.
  @Post("admin/:id/status")
  @Roles("admin")
  @RequirePermissions("sellers:approve")
  setStatus(@Param("id") id: string, @Body() dto: SellerStatusDto) {
    return this.sellers.setStatus(id, dto.status, {
      reason: dto.reason ?? dto.rejectReason,
      suspendDays: dto.suspendDays,
    });
  }

  @Get("admin/:id/dashboard")
  @Roles("admin")
  @RequirePermissions("sellers:read")
  adminDashboard(@Param("id") id: string) {
    return this.sellers.adminDashboard(id);
  }

  @Get("admin/:id/products")
  @Roles("admin")
  @RequirePermissions("sellers:read")
  adminProducts(@Param("id") id: string) {
    return this.sellers.adminProducts(id);
  }

  // Direct messaging + per-seller chat permission
  @Get("admin/:id/messages")
  @Roles("admin")
  @RequirePermissions("sellers:read")
  adminMessages(@Param("id") id: string) {
    return this.sellers.adminMessages(id);
  }

  @Post("admin/:id/messages")
  @Roles("admin")
  @RequirePermissions("sellers:write")
  adminSend(@Param("id") id: string, @Body() dto: SellerMessageDto) {
    return this.sellers.adminSend(id, dto.body, dto.kind);
  }

  @Post("admin/:id/chat")
  @Roles("admin")
  @RequirePermissions("sellers:write")
  setSellerChat(@Param("id") id: string, @Body() dto: ChatToggleDto) {
    return this.sellers.setSellerChat(id, dto.enabled);
  }
}
