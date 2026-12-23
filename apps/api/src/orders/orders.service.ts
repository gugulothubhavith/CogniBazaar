import { randomBytes } from "node:crypto";
import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from "@nestjs/common";
import { leadImage } from "../catalog/product-images";
import { CouponsService } from "../coupons/coupons.service";
import { DocumentsService } from "../documents/documents.service";
import { PrismaService } from "../prisma/prisma.service";
import { RealtimeGateway } from "../realtime/realtime.gateway";
import { SettingsService } from "../settings/settings.service";
import type { CreateOrderDto } from "./dto";

// Fulfillment progression the admin can advance an order through.
const ORDER_STATUSES = [
  "placed",
  "packed",
  "shipped",
  "out_for_delivery",
  "delivered",
  "cancelled",
] as const;
type OrderStatus = (typeof ORDER_STATUSES)[number];

@Injectable()
export class OrdersService {
  private readonly log = new Logger("OrdersService");

  constructor(
    private readonly prisma: PrismaService,
    private readonly realtime: RealtimeGateway,
    private readonly settings: SettingsService,
    private readonly coupons: CouponsService,
    private readonly documents: DocumentsService,
  ) {}

  async create(userId: string, dto: CreateOrderDto) {
    const products = await this.prisma.product.findMany({
      where: { id: { in: dto.items.map((i) => i.productId) } },
    });
    const byId = new Map(products.map((p) => [p.id, p]));

    const items = dto.items.flatMap((i) => {
      const p = byId.get(i.productId);
      if (!p) return [];
      return [
        {
          productId: p.id,
          title: p.title,
          emoji: p.emoji,
          // Frozen alongside title and price: the buyer's order history should
          // keep showing the product they actually bought, even after the
          // seller re-shoots it or swaps the gallery.
          image: leadImage(p),
          price: p.price,
          qty: i.qty,
        },
      ];
    });
    if (items.length === 0) throw new BadRequestException("No valid items in order");

    const subtotal = items.reduce((n, i) => n + i.price * i.qty, 0);

    // ── Per-category sale commission (admin-controlled) ──
    // Effective rate per item: the category's own rate when commissionEnabled,
    // else the seller's rate, else the global default — all gated by the master
    // commission switch. This is the platform's cut (a ledger figure), not added
    // to what the buyer pays.
    const commissionCfg = await this.settings.commissionConfig();
    const catSlugs = Array.from(new Set(products.map((p) => p.categorySlug)));
    const sellerIds = Array.from(new Set(products.map((p) => p.sellerId)));
    const [categories, sellers] = await Promise.all([
      this.prisma.category.findMany({ where: { slug: { in: catSlugs } } }),
      this.prisma.seller.findMany({ where: { id: { in: sellerIds } }, select: { id: true, commissionPct: true } }),
    ]);
    const catBySlug = new Map(categories.map((c) => [c.slug, c]));
    const pctBySeller = new Map(sellers.map((s) => [s.id, s.commissionPct]));
    const commissionFor = (p: { categorySlug: string; sellerId: string }): number => {
      // The global master switch wins: when commissions are off, charge nothing,
      // even for categories that individually enable commission.
      if (!commissionCfg.enabled) return 0;
      const cat = catBySlug.get(p.categorySlug);
      if (cat?.commissionEnabled) return cat.commissionPct;
      return pctBySeller.get(p.sellerId) ?? commissionCfg.defaultPct;
    };
    const sellerCommissionAmt = items.reduce((sum, i) => {
      const p = byId.get(i.productId);
      if (!p) return sum;
      return sum + Math.round((i.price * i.qty * commissionFor(p)) / 100);
    }, 0);

    // ── Per-order platform fee (admin-controlled) ──
    const fee = await this.settings.platformFee();
    const platformFeeAmt = fee.enabled ? fee.amount : 0;

    // ── Optional order coupon (storefront cart) ──
    // Validate only here (no increment) — the use is claimed after the order is
    // durably committed, so a rolled-back order never burns a coupon.
    let couponDiscountAmt = 0;
    let couponCode: string | null = null;
    let freeShipping = false;
    if (dto.couponCode?.trim()) {
      const q = await this.coupons.validate(dto.couponCode, subtotal, items.length, { scope: "orders" });
      if (q.valid) {
        freeShipping = q.freeShipping;
        if (q.type === "percent" || q.type === "fixed") {
          couponDiscountAmt = q.discount;
          couponCode = q.code;
        }
      }
    }

    // ── Courier charge, passed through ──
    // Same rule as the cart quote and the payment total; see
    // SettingsService.deliveryCharge.
    const deliveryFeeAmt = await this.settings.deliveryCharge(subtotal, freeShipping);

    const total = Math.max(0, subtotal + platformFeeAmt + deliveryFeeAmt - couponDiscountAmt);
    // Collision-resistant tracking id: time component + 24 random bits.
    const trackingId = `CGBZ${Date.now().toString(36).toUpperCase()}${randomBytes(3)
      .toString("hex")
      .toUpperCase()}IN`;

    // Primary seller = the seller of the first item's product. The seller must
    // accept the order (approvalStatus: pending) before it is fulfilled.
    const primarySellerId = byId.get(items[0].productId)?.sellerId ?? null;

    // ── Delivery address, snapshotted ──
    // Addresses are editable and deletable. Storing only a reference means a
    // shopper who later moves house changes where every past invoice says their
    // order went, so the values are frozen onto the order here.
    const address = dto.addressId
      ? await this.prisma.address.findFirst({ where: { id: dto.addressId, userId } })
      : await this.prisma.address.findFirst({ where: { userId }, orderBy: { isDefault: "desc" } });
    const shipToJson = address
      ? JSON.stringify({
          name: address.name,
          phone: address.phone,
          line: address.line,
          city: address.city,
          state: address.state ?? null,
          pincode: address.pincode,
        })
      : null;

    // ── Atomic inventory + order creation ──
    // Decrement each product's stock under a conditional guard so concurrent
    // orders can never oversell; if any item lacks stock the whole tx rolls back.
    const order = await this.prisma.$transaction(async (tx) => {
      for (const it of items) {
        const claimed = await tx.product.updateMany({
          where: { id: it.productId, stock: { gte: it.qty } },
          data: { stock: { decrement: it.qty } },
        });
        if (claimed.count === 0) {
          throw new BadRequestException(`Insufficient stock for "${it.title}"`);
        }
      }
      // Mark anything now depleted as out of stock.
      await tx.product.updateMany({
        where: { id: { in: items.map((i) => i.productId) }, stock: { lte: 0 } },
        data: { inStock: false },
      });
      return tx.order.create({
        data: {
          userId,
          subtotal,
          platformFeeAmt,
          deliveryFeeAmt,
          sellerCommissionAmt,
          couponCode,
          couponDiscountAmt,
          total,
          paymentMethod: dto.paymentMethod ?? "razorpay",
          status: "placed",
          approvalStatus: "pending",
          sellerId: primarySellerId,
          addressId: address?.id ?? null,
          shipToJson,
          trackingId,
          courier: "CogniShip Express",
          items: { create: items },
        },
        include: { items: true },
      });
    });

    // Claim the coupon use only now that the order is committed.
    if (couponCode && dto.couponCode) {
      await this.coupons.redeem(dto.couponCode, subtotal, items.length, { scope: "orders" });
    }

    // Issue the customer invoice at order placement (order creation happens
    // post-payment in both the Razorpay and mock flows). issue() is idempotent
    // per type+order, so the delivered-time hook stays harmless. Best-effort —
    // never blocks the order.
    try {
      await this.documents.issue("customer_invoice", { orderId: order.id });
    } catch (err) {
      this.log.warn(`customer invoice generation failed for ${order.id}: ${String(err)}`);
    }

    // Real-time: notify the buyer's room + a marketplace-wide live insight.
    this.realtime.toUser(userId, "order:created", {
      id: order.id,
      total: order.total,
      status: order.status,
      trackingId: order.trackingId,
    });
    this.realtime.broadcast("marketplace:order", { total: order.total, items: items.length });

    // Notify the responsible seller of the incoming order (best-effort).
    if (primarySellerId) {
      try {
        const seller = await this.prisma.seller.findUnique({
          where: { id: primarySellerId },
          select: { userId: true },
        });
        if (seller) {
          this.realtime.toUser(seller.userId, "order:incoming", {
            id: order.id,
            total: order.total,
            approvalStatus: order.approvalStatus,
            items: items.length,
          });
        }
      } catch {
        // realtime is best-effort; never fail order creation on notify errors.
      }
    }

    return order;
  }

  /** Admin control plane: every order with customer identity, newest first. */
  listAll(take = 200) {
    return this.prisma.order.findMany({
      include: {
        items: true,
        user: { select: { id: true, name: true, email: true } },
      },
      orderBy: { createdAt: "desc" },
      take: Math.min(Math.max(1, take), 500),
    });
  }

  listMine(userId: string, take = 100) {
    return this.prisma.order.findMany({
      where: { userId },
      include: { items: true },
      orderBy: { createdAt: "desc" },
      take: Math.min(Math.max(1, take), 100),
    });
  }

  async getOne(userId: string, id: string) {
    const order = await this.prisma.order.findFirst({
      where: { id, userId },
      include: { items: true },
    });
    if (!order) throw new NotFoundException("Order not found");
    return order;
  }


  /**
   * A seller (or admin) says the order has arrived.
   *
   * Records a *claim*, not a fact. The status moves to "delivered" so tracking
   * reflects reality, but the returns clock does not start until the customer
   * confirms or the grace period elapses — see delivery-confirmation.ts.
   */
  async claimDelivered(actor: { id: string; role: string }, orderId: string) {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      select: { id: true, sellerId: true, status: true, userId: true },
    });
    if (!order) throw new NotFoundException("Order not found");

    if (actor.role === "seller") {
      const seller = await this.prisma.seller.findUnique({
        where: { userId: actor.id },
        select: { id: true },
      });
      // Scoped to the seller's own orders. Without this a seller could close
      // another merchant's order and start a stranger's return clock.
      if (!seller || seller.id !== order.sellerId) {
        throw new ForbiddenException("That order is not yours.");
      }
    } else if (actor.role !== "admin") {
      throw new ForbiddenException("Only the seller or an administrator can do this.");
    }

    if (order.status === "cancelled") {
      throw new BadRequestException("A cancelled order cannot be marked delivered.");
    }

    const updated = await this.prisma.order.update({
      where: { id: orderId },
      data: {
        status: "delivered",
        deliveryClaimedAt: new Date(),
        deliveryClaimedById: actor.id,
      },
      include: { items: true },
    });

    // Tell the customer, because the whole point is that they get to disagree.
    this.realtime.toUser(order.userId, "order:updated", { orderId, status: "delivered" });
    return updated;
  }

  /** The customer agreeing it arrived. This is what opens returns. */
  async confirmDelivered(userId: string, orderId: string) {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      select: { id: true, userId: true, status: true, deliveryConfirmedAt: true },
    });
    if (!order) throw new NotFoundException("Order not found");
    if (order.userId !== userId) throw new ForbiddenException("Not your order");
    if (order.deliveryConfirmedAt) return order;

    const now = new Date();
    return this.prisma.order.update({
      where: { id: orderId },
      data: {
        status: "delivered",
        deliveryConfirmedAt: now,
        // The confirmed instant is the one the returns policy measures from.
        deliveredAt: now,
      },
      include: { items: true },
    });
  }

  /**
   * Admin fulfillment control: advance an order's status. Reaching "delivered"
   * triggers the customer tax invoice (per spec: invoice generated only after
   * successful delivery). Document generation is best-effort and never blocks
   * the status update.
   */
  async setStatus(orderId: string, status: string) {
    if (!ORDER_STATUSES.includes(status as OrderStatus)) {
      throw new BadRequestException(`Invalid order status: ${status}`);
    }
    const order = await this.prisma.order.findUnique({ where: { id: orderId } });
    if (!order) throw new NotFoundException("Order not found");

    // Forward-only fulfillment transitions — prevents reopening closed orders or
    // re-triggering invoice generation (e.g. delivered → placed → delivered).
    const TRANSITIONS: Record<string, OrderStatus[]> = {
      placed: ["packed", "cancelled"],
      packed: ["shipped", "cancelled"],
      shipped: ["out_for_delivery", "cancelled"],
      out_for_delivery: ["delivered"],
      delivered: [],
      cancelled: [],
    };
    if (order.status !== status && !(TRANSITIONS[order.status] ?? []).includes(status as OrderStatus)) {
      throw new BadRequestException(`Cannot change order status from "${order.status}" to "${status}".`);
    }

    const updated = await this.prisma.order.update({
      where: { id: orderId },
      data: {
        status,
        // Stamped once, on the transition into "delivered". Returns are measured
        // from this instant, so it must not move if the order is edited later.
        ...(status === "delivered" ? { deliveredAt: new Date() } : {}),
      },
      include: { items: true },
    });

    this.realtime.toUser(order.userId, "order:updated", { orderId, status });

    if (status === "delivered") {
      try {
        await this.documents.issue("customer_invoice", { orderId });
      } catch (err) {
        this.log.warn(`customer invoice generation failed for ${orderId}: ${String(err)}`);
      }
    }
    return updated;
  }
}
