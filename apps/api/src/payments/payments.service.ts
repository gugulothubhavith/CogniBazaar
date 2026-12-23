import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { CouponsService } from "../coupons/coupons.service";
import { OrdersService } from "../orders/orders.service";
import { PrismaService } from "../prisma/prisma.service";
import { RealtimeGateway } from "../realtime/realtime.gateway";
import { SettingsService } from "../settings/settings.service";
import { PAYMENT_GATEWAY, type PaymentGateway } from "./gateway";
import type { SandboxInstrument, SandboxOutcome } from "./sandbox.service";
import { SandboxGatewayService } from "./sandbox.service";

type CartItem = { productId: string; qty: number };

/**
 * Customer order payments — pay-before-placing.
 *
 * 1. `initOrder` recomputes the true payable total server-side (subtotal +
 *    platform fee − coupon), creates a gateway order and parks the cart in a
 *    PaymentIntent. The browser opens the checkout window with the returned id.
 * 2. `verifyOrder` validates the HMAC signature, then builds the real Order via
 *    OrdersService.create. Unpaid carts never become orders.
 * 3. The webhook (`markPaidByGatewayOrderId`) is a redundant safety net that
 *    finalizes the order even if the browser closes mid-redirect.
 *
 * There is no cash-on-delivery path: the platform has no owned last-mile
 * network, so it cannot collect cash at the door. Historic COD orders keep their
 * `legacy_cod` label for the audit trail.
 *
 * Realtime: on success we push `payment:success` to the buyer's socket room so
 * the UI flips to "Paid" instantly.
 */
@Injectable()
export class PaymentsService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(PAYMENT_GATEWAY) private readonly gateway: PaymentGateway,
    private readonly sandbox: SandboxGatewayService,
    private readonly orders: OrdersService,
    private readonly settings: SettingsService,
    private readonly coupons: CouponsService,
    private readonly realtime: RealtimeGateway,
  ) {}

  /** Public config the browser needs to open the checkout window. */
  config() {
    return {
      provider: this.gateway.id,
      configured: this.gateway.configured,
      keyId: this.gateway.publicKeyId,
    };
  }

  /** Recompute the payable total for a cart (mirrors OrdersService money math). */
  private async price(items: CartItem[], couponCode?: string) {
    const products = await this.prisma.product.findMany({
      where: { id: { in: items.map((i) => i.productId) } },
      select: { id: true, price: true },
    });
    const priceById = new Map(products.map((p) => [p.id, p.price]));
    const valid = items.filter((i) => priceById.has(i.productId) && i.qty > 0);
    if (valid.length === 0) throw new BadRequestException("No valid items in cart");

    const subtotal = valid.reduce((n, i) => n + (priceById.get(i.productId) ?? 0) * i.qty, 0);
    const fee = await this.settings.platformFee();
    const platformFeeAmt = fee.enabled ? fee.amount : 0;

    let discount = 0;
    let freeShipping = false;
    if (couponCode?.trim()) {
      const q = await this.coupons.validate(couponCode, subtotal, valid.length, { scope: "orders" });
      if (q.valid) {
        freeShipping = q.freeShipping;
        if (q.type === "percent" || q.type === "fixed") discount = q.discount;
      }
    }
    // Delivery uses the same rule OrdersService applies when it writes the order,
    // so the quoted total and the charged total cannot diverge.
    const deliveryFeeAmt = await this.settings.deliveryCharge(subtotal, freeShipping);

    const total = Math.max(1, subtotal + platformFeeAmt + deliveryFeeAmt - discount); // gateways need ≥ ₹1
    return { subtotal, platformFeeAmt, deliveryFeeAmt, discount, total };
  }

  /**
   * Quote a cart without committing to anything.
   *
   * The checkout review step shows the same numbers the payment will charge, and
   * they are computed here rather than in the browser — a client-side total is a
   * suggestion, not a price.
   */
  async quote(items: CartItem[], couponCode?: string) {
    const breakdown = await this.price(items, couponCode);
    return { ...breakdown, currency: "INR" };
  }

  /** The delivery address must exist and belong to the buyer. */
  private async resolveAddress(userId: string, addressId?: string) {
    if (addressId) {
      const address = await this.prisma.address.findFirst({ where: { id: addressId, userId } });
      if (!address) throw new NotFoundException("That delivery address no longer exists.");
      return address;
    }
    const fallback = await this.prisma.address.findFirst({
      where: { userId },
      orderBy: { isDefault: "desc" },
    });
    if (!fallback) {
      throw new BadRequestException("Add a delivery address before paying.");
    }
    return fallback;
  }

  /** Step 1 — create a gateway order and park the cart. */
  async initOrder(
    userId: string,
    dto: { items: CartItem[]; couponCode?: string; addressId?: string; idempotencyKey?: string },
  ) {
    const breakdown = await this.price(dto.items, dto.couponCode);
    const address = await this.resolveAddress(userId, dto.addressId);

    // ── Idempotency ──
    // The browser sends one key per checkout attempt. A double-clicked button or
    // a retry after a dropped response must reuse the same gateway order; two
    // orders for one intent is how a shopper gets charged twice.
    const key = dto.idempotencyKey?.trim();
    if (key) {
      const existing = await this.prisma.paymentIntent.findUnique({ where: { idempotencyKey: key } });
      if (existing) {
        if (existing.userId !== userId) {
          throw new ForbiddenException("That checkout belongs to another account.");
        }
        if (existing.status === "consumed" && existing.orderId) {
          return { alreadyPaid: true as const, orderId: existing.orderId, breakdown };
        }
        if (existing.amount !== breakdown.total) {
          // The cart or a price changed between attempts. Refusing is safer than
          // charging either the old or the new figure without the shopper seeing it.
          throw new ConflictException(
            "Your basket changed since you started paying. Go back and review the new total.",
          );
        }
        return this.initResponse(existing.id, existing.razorpayOrderId ?? "", breakdown);
      }
    }

    if (!this.gateway.configured) {
      throw new ForbiddenException(
        "Online payments are not configured on this server. Please try again later.",
      );
    }

    const gatewayOrder = await this.gateway.createOrder(
      breakdown.total,
      `order_${userId.slice(0, 8)}_${Date.now()}`,
      { userId, kind: "order" },
    );

    const intent = await this.prisma.paymentIntent.create({
      data: {
        userId,
        kind: "order",
        provider: this.gateway.id,
        idempotencyKey: key ?? null,
        razorpayOrderId: gatewayOrder.id,
        amount: breakdown.total,
        itemsJson: JSON.stringify(dto.items),
        couponCode: dto.couponCode ?? null,
        addressId: address.id,
        status: "created",
      },
    });

    return this.initResponse(intent.id, gatewayOrder.id, breakdown);
  }

  private initResponse(
    intentId: string,
    gatewayOrderId: string,
    breakdown: {
      subtotal: number;
      platformFeeAmt: number;
      deliveryFeeAmt: number;
      discount: number;
      total: number;
    },
  ) {
    return {
      alreadyPaid: false as const,
      provider: this.gateway.id,
      intentId,
      keyId: this.gateway.publicKeyId,
      gatewayOrderId,
      amount: breakdown.total,
      amountPaise: Math.round(breakdown.total * 100),
      currency: "INR",
      breakdown,
    };
  }

  /**
   * Sandbox only — stand in for the shopper completing the hosted payment page.
   *
   * The signature is minted server-side with the sandbox's real HMAC key, so the
   * verify step that follows is the genuine verification, not a bypass. The
   * intent is checked against the caller first: without that, anyone could
   * settle a stranger's checkout.
   */
  async settleSandbox(
    userId: string,
    dto: { gatewayOrderId: string; instrument: SandboxInstrument; outcome: SandboxOutcome },
  ) {
    if (this.gateway.id !== "sandbox") {
      throw new ForbiddenException("The sandbox gateway is not active on this server.");
    }
    const intent = await this.prisma.paymentIntent.findUnique({
      where: { razorpayOrderId: dto.gatewayOrderId },
    });
    if (!intent || intent.userId !== userId) throw new NotFoundException("Payment intent not found");
    if (intent.status === "consumed") {
      throw new ConflictException("This payment has already been completed.");
    }

    const { paymentId, signature } = this.sandbox.settle(
      dto.gatewayOrderId,
      dto.instrument,
      dto.outcome,
    );
    return { gatewayOrderId: dto.gatewayOrderId, paymentId, signature };
  }

  /** Step 2 — verify the checkout signature and place the order. */
  async verifyOrder(
    userId: string,
    dto: { gatewayOrderId: string; paymentId: string; signature: string },
  ) {
    const ok = this.gateway.verifySignature(dto.gatewayOrderId, dto.paymentId, dto.signature);
    if (!ok) throw new BadRequestException("Payment verification failed (invalid signature).");

    const intent = await this.prisma.paymentIntent.findUnique({
      where: { razorpayOrderId: dto.gatewayOrderId },
    });
    if (!intent || intent.userId !== userId) throw new NotFoundException("Payment intent not found");

    const order = await this.finalize(intent.id, dto.paymentId);
    return { ok: true, order };
  }

  /** Webhook path — finalize by gateway order id (idempotent). */
  async markPaidByGatewayOrderId(gatewayOrderId: string, paymentId: string) {
    const intent = await this.prisma.paymentIntent.findUnique({
      where: { razorpayOrderId: gatewayOrderId },
    });
    if (!intent) return;
    await this.finalize(intent.id, paymentId);
  }

  /**
   * Idempotently turn a paid intent into a real Order. Reuses OrdersService so
   * commission, platform fee and coupon redemption all run exactly once.
   */
  private async finalize(intentId: string, paymentId: string) {
    const intent = await this.prisma.paymentIntent.findUnique({ where: { id: intentId } });
    if (!intent) throw new NotFoundException("Payment intent not found");
    if (intent.status === "consumed" && intent.orderId) {
      return this.prisma.order.findUnique({ where: { id: intent.orderId }, include: { items: true } });
    }

    // Atomically claim the intent (created → processing) so a concurrent webhook +
    // browser verify can never both create an order for the same payment.
    const claimed = await this.prisma.paymentIntent.updateMany({
      where: { id: intentId, status: "created" },
      data: { status: "processing" },
    });
    if (claimed.count === 0) {
      const latest = await this.prisma.paymentIntent.findUnique({ where: { id: intentId } });
      if (latest?.orderId) {
        return this.prisma.order.findUnique({ where: { id: latest.orderId }, include: { items: true } });
      }
      throw new BadRequestException("This payment is already being processed.");
    }

    try {
      const method = (await this.gateway.fetchPayment(paymentId))?.method ?? null;
      const items = JSON.parse(intent.itemsJson) as CartItem[];

      // Build the real order (money math, commission, realtime order:created all here).
      const order = await this.orders.create(intent.userId, {
        items,
        couponCode: intent.couponCode ?? undefined,
        addressId: intent.addressId ?? undefined,
        paymentMethod: intent.provider,
      });

      await this.prisma.paymentIntent.update({
        where: { id: intent.id },
        data: { status: "consumed", providerRef: paymentId, method, orderId: order.id },
      });

      // Realtime: tell the buyer the payment landed and the order is placed.
      this.realtime.toUser(intent.userId, "payment:success", {
        kind: "order",
        orderId: order.id,
        amount: intent.amount,
        method,
      });

      return order;
    } catch (err) {
      // Release the claim so a retry (e.g. the webhook) can finalize this payment.
      await this.prisma.paymentIntent.updateMany({
        where: { id: intentId, status: "processing" },
        data: { status: "created" },
      });
      throw err;
    }
  }
}
