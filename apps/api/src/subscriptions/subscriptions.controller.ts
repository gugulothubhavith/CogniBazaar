import { Body, Controller, Get, Param, Patch, Post, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { type AuthUser, CurrentUser } from "../common/decorators/current-user.decorator";
import { Roles } from "../common/decorators/roles.decorator";
import { JwtAuthGuard } from "../common/guards/jwt-auth.guard";
import { RolesGuard } from "../common/guards/roles.guard";
import { CheckoutDto, QuoteDto, UpdatePlanDto, VerifySubscriptionDto } from "./dto";
import { SubscriptionsService } from "./subscriptions.service";
import { PermissionsGuard } from "../rbac/permissions.guard";
import { RequirePermissions } from "../rbac/require-permissions.decorator";

@ApiTags("subscriptions")
@Controller("subscriptions")
export class SubscriptionsController {
  constructor(private readonly subscriptions: SubscriptionsService) {}

  // ── Public — enabled plans for the seller pricing UI ──
  @Get("plans")
  plans() {
    return this.subscriptions.listPlans({ enabledOnly: true });
  }

  // ── Seller self-service ──
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles("seller")
  @Get("me")
  mine(@CurrentUser() user: AuthUser) {
    return this.subscriptions.mine(user.sub);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles("seller")
  @Post("quote")
  quote(@Body() dto: QuoteDto) {
    return this.subscriptions.quote(dto.planKey, dto.tier, dto.couponCode);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles("seller")
  @Post("checkout")
  checkout(@CurrentUser() user: AuthUser, @Body() dto: CheckoutDto) {
    return this.subscriptions.checkout(user.sub, dto.planKey, dto.tier, dto.couponCode);
  }

  // ── Real-time Razorpay checkout (cards / netbanking / UPI) ──
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles("seller")
  @Post("checkout/init")
  initCheckout(@CurrentUser() user: AuthUser, @Body() dto: CheckoutDto) {
    return this.subscriptions.initCheckout(user.sub, dto.planKey, dto.tier, dto.couponCode);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles("seller")
  @Post("checkout/verify")
  verifyCheckout(@CurrentUser() user: AuthUser, @Body() dto: VerifySubscriptionDto) {
    return this.subscriptions.verifyCheckout(user.sub, dto);
  }

  // ── Admin ──
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles("admin")
  @RequirePermissions("finance:read")
  @Get("admin/plans")
  adminPlans() {
    return this.subscriptions.listPlans();
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles("admin")
  @RequirePermissions("settings:write")
  @Patch("admin/plans/:key")
  updatePlan(@Param("key") key: string, @Body() dto: UpdatePlanDto, @CurrentUser() user: AuthUser) {
    return this.subscriptions.updatePlan(key, dto, user);
  }
}
