import { Body, Controller, Get, Post, Req, UseGuards } from "@nestjs/common";
import type { RawBodyRequest } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import type { Request } from "express";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import { JwtAuthGuard } from "../common/guards/jwt-auth.guard";
import { SubscriptionsService } from "../subscriptions/subscriptions.service";
import {
  InitOrderPaymentDto,
  QuoteCartDto,
  SandboxSettleDto,
  VerifyPaymentDto,
} from "./dto";
import { PaymentsService } from "./payments.service";
import { RazorpayService } from "./razorpay.service";

@ApiTags("payments")
@Controller("payments")
export class PaymentsController {
  constructor(
    private readonly payments: PaymentsService,
    private readonly razorpay: RazorpayService,
    private readonly subscriptions: SubscriptionsService,
  ) {}

  // ── Public: which gateway is active, and the key the browser needs ──
  @Get("config")
  config() {
    return this.payments.config();
  }

  /**
   * Price a basket. Public because the cart is usable before signing in, and it
   * reveals nothing the catalogue does not already show.
   */
  @Post("quote")
  quote(@Body() dto: QuoteCartDto) {
    return this.payments.quote(dto.items, dto.couponCode);
  }

  // ── Customer order: pay-before-placing ──
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Post("orders/init")
  initOrder(@CurrentUser("sub") userId: string, @Body() dto: InitOrderPaymentDto) {
    return this.payments.initOrder(userId, dto);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Post("orders/verify")
  verifyOrder(@CurrentUser("sub") userId: string, @Body() dto: VerifyPaymentDto) {
    return this.payments.verifyOrder(userId, dto);
  }

  /**
   * Sandbox gateway only — the in-app payment window posts here instead of
   * redirecting to a hosted page. Rejected outright when the sandbox is not the
   * active gateway, so it cannot be used to mint signatures against a live one.
   */
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Post("sandbox/settle")
  settleSandbox(@CurrentUser("sub") userId: string, @Body() dto: SandboxSettleDto) {
    return this.payments.settleSandbox(userId, dto);
  }

  /**
   * Razorpay webhook — no auth; trust comes from the HMAC signature over the raw
   * body. Idempotently finalizes whichever flow the order id belongs to (order
   * intent or subscription). Always returns 200 so Razorpay stops retrying once
   * we've accepted it.
   */
  @Post("webhook")
  async webhook(@Req() req: RawBodyRequest<Request>) {
    const signature = req.headers["x-razorpay-signature"] as string | undefined;
    const raw = req.rawBody?.toString("utf8") ?? "";
    if (!signature || !this.razorpay.verifyWebhook(raw, signature)) {
      return { ok: false, reason: "invalid signature" };
    }
    const event = JSON.parse(raw) as {
      event: string;
      payload?: { payment?: { entity?: { id?: string; order_id?: string } } };
    };
    const payment = event.payload?.payment?.entity;
    if (event.event === "payment.captured" && payment?.order_id && payment.id) {
      // Try the order-intent path; subscriptions verify via the callback route.
      await this.payments.markPaidByGatewayOrderId(payment.order_id, payment.id);
      await this.subscriptions.markPaidByRazorpayOrderId(payment.order_id, payment.id);
    }
    return { ok: true };
  }
}
