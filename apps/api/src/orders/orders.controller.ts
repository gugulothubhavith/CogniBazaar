import { Body, Controller, ForbiddenException, Get, Param, Patch, Post, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import { Roles } from "../common/decorators/roles.decorator";
import { JwtAuthGuard } from "../common/guards/jwt-auth.guard";
import { RolesGuard } from "../common/guards/roles.guard";
import { CreateOrderDto, OrderStatusDto } from "./dto";
import { OrdersService } from "./orders.service";
import { PermissionsGuard } from "../rbac/permissions.guard";
import { RequirePermissions } from "../rbac/require-permissions.decorator";

@ApiTags("orders")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller("orders")
export class OrdersController {
  constructor(private readonly orders: OrdersService) {}

  @Post()
  create(@CurrentUser("sub") userId: string, @Body() dto: CreateOrderDto) {
    // Direct order creation bypasses payment. In production, orders must be placed
    // through the payment flow (POST /payments init → verify → finalize), which
    // calls OrdersService.create only after the Razorpay signature is verified.
    // The free/mock path remains available outside production for local/demo use.
    if (process.env.NODE_ENV === "production") {
      throw new ForbiddenException("Orders must be placed through payment checkout.");
    }
    return this.orders.create(userId, dto);
  }

  @Get()
  mine(@CurrentUser("sub") userId: string) {
    return this.orders.listMine(userId);
  }

  // Admin control plane: list every order with customer identity.
  @Get("admin/all")
  @UseGuards(RolesGuard)
  @Roles("admin")
  @RequirePermissions("orders:read")
  all() {
    return this.orders.listAll();
  }

  @Get(":id")
  one(@CurrentUser("sub") userId: string, @Param("id") id: string) {
    return this.orders.getOne(userId, id);
  }

  // Admin fulfillment control. Marking "delivered" generates the customer invoice.
  @Patch(":id/status")
  @UseGuards(RolesGuard)
  @Roles("admin")
  @RequirePermissions("orders:write")
  setStatus(@Param("id") id: string, @Body() dto: OrderStatusDto) {
    return this.orders.setStatus(id, dto.status);
  }

  /**
   * Seller-facing: mark an order delivered.
   *
   * Guarded by role here and by ownership in the service — a seller may only
   * close their own orders. Deliberately a separate endpoint from the admin
   * status control: this one records a claim awaiting the customer, not a
   * unilateral state change.
   */
  @Post(":id/delivery/claim")
  @UseGuards(RolesGuard)
  @Roles("seller", "admin")
  claimDelivered(
    @CurrentUser("sub") userId: string,
    @CurrentUser("role") role: string,
    @Param("id") id: string,
  ) {
    return this.orders.claimDelivered({ id: userId, role }, id);
  }

  /** Customer-facing: confirm it actually arrived. Opens the returns window. */
  @Post(":id/delivery/confirm")
  confirmDelivered(@CurrentUser("sub") userId: string, @Param("id") id: string) {
    return this.orders.confirmDelivered(userId, id);
  }
}
