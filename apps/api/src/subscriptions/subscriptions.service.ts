import {
  ForbiddenException,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import type { SubscriptionPlan } from "@prisma/client";
import { AuditService } from "../audit/audit.service";
import type { Actor } from "../catalog/catalog.service";
import { CouponsService } from "../coupons/coupons.service";
import { RazorpayService } from "../payments/razorpay.service";
import { PrismaService } from "../prisma/prisma.service";
import { RealtimeGateway } from "../realtime/realtime.gateway";
import { SettingsService } from "../settings/settings.service";
import type { UpdatePlanDto } from "./dto";
import { PAYMENT_PROVIDER, type PaymentProvider } from "./payment.provider";

const TIER_MONTHS: Record<string, number> = { monthly: 1, half_yearly: 6, yearly: 12 };

export type PlanAccess = {
  businessSeller: boolean;
  aiCogni: boolean;
  businessExpiresAt: Date | null;
  aiExpiresAt: Date | null;
};

@Injectable()
export class SubscriptionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly coupons: CouponsService,
    private readonly settings: SettingsService,
    private readonly razorpay: RazorpayService,
    private readonly realtime: RealtimeGateway,
    @Inject(PAYMENT_PROVIDER) private readonly payments: PaymentProvider,
  ) {}

  // ── Plans ──

  /** Public plan list (sellers see enabled plans only). */
  async listPlans(opts: { enabledOnly?: boolean } = {}) {
    const plans = await this.prisma.subscriptionPlan.findMany({
      where: opts.enabledOnly ? { enabled: true } : undefined,
      orderBy: { required: "desc" },
    });
    return plans.map((p) => this.shapePlan(p));
  }

  async updatePlan(key: string, dto: UpdatePlanDto, actor?: Actor) {
    const plan = await this.prisma.subscriptionPlan.findUnique({ where: { key } });
    if (!plan) throw new NotFoundException("Plan not found");
    const data: Record<string, unknown> = { ...dto };
    if (dto.features !== undefined) data.features = JSON.stringify(dto.features);
    const updated = await this.prisma.subscriptionPlan.update({ where: { key }, data });
    await this.audit.record({
      actor: actor ? { id: actor.sub, email: actor.email, role: actor.role } : null,
      action: "subscription.plan.update",
      entity: "SubscriptionPlan",
      entityId: key,
      summary: `Updated plan ${updated.name}`,
      meta: { ...dto },
    });
    return this.shapePlan(updated);
  }

  // ── Pricing / quotes ──

  private tierPrice(plan: SubscriptionPlan, tier: string): number {
    if (tier === "monthly") return plan.priceMonthly;
    if (tier === "half_yearly") return plan.priceHalf;
    return plan.priceYearly;
  }

  /** Price preview with an optional subscription coupon applied. */
  async quote(planKey: string, tier: string, couponCode?: string) {
    const plan = await this.prisma.subscriptionPlan.findUnique({ where: { key: planKey } });
    if (!plan) throw new NotFoundException("Plan not found");
    const basePrice = this.tierPrice(plan, tier);
    let discount = 0;
    let couponMessage: string | null = null;
    let couponValid = false;
    if (couponCode?.trim()) {
      const q = await this.coupons.validate(couponCode, basePrice, 1, {
        scope: "subscriptions",
        planKey,
      });
      couponValid = q.valid;
      couponMessage = q.message;
      // free_shipping / bxgy are meaningless for subscriptions → discount only.
      if (q.valid && (q.type === "percent" || q.type === "fixed")) discount = q.discount;
    }
    const payable = Math.max(0, basePrice - discount);
    return {
      planKey,
      planName: plan.name,
      tier,
      months: TIER_MONTHS[tier] ?? 12,
      basePrice,
      discount,
      payable,
      coupon: couponCode?.trim()
        ? { code: couponCode.trim().toUpperCase(), valid: couponValid, message: couponMessage }
        : null,
    };
  }

  // ── Checkout (seller buys/renews) ──

  /** Validate a checkout request and resolve plan + discounted price (no side effects). */
  private async prepareCheckout(userId: string, planKey: string, tier: string, couponCode?: string) {
    const seller = await this.resolveSeller(userId);
    if (seller.status !== "approved") {
      throw new ForbiddenException("Your seller account must be approved before subscribing.");
    }
    if (!(await this.settings.toggle("subscriptions_enabled")).enabled) {
      throw new ForbiddenException("Subscriptions are currently disabled.");
    }
    const plan = await this.prisma.subscriptionPlan.findUnique({ where: { key: planKey } });
    if (!plan) throw new NotFoundException("Plan not found");
    if (!plan.enabled) throw new ForbiddenException("This plan is currently unavailable.");

    const basePrice = this.tierPrice(plan, tier);
    let discount = 0;
    if (couponCode?.trim()) {
      const q = await this.coupons.validate(couponCode, basePrice, 1, { scope: "subscriptions", planKey });
      if (!q.valid) throw new ForbiddenException(q.message);
      if (q.type === "percent" || q.type === "fixed") discount = q.discount;
    }
    const payable = Math.max(0, basePrice - discount);
    return { seller, plan, payable, discount };
  }

  /**
   * Step 1 (real gateway) — create a Razorpay order for the plan and store a
   * pending SubscriptionPayment keyed by razorpayOrderId. The browser opens
   * Checkout; activation happens only after verify/webhook.
   */
  async initCheckout(userId: string, planKey: string, tier: string, couponCode?: string) {
    if (!this.razorpay.configured) {
      throw new ForbiddenException("Online payments are not configured. Add RAZORPAY_KEY_ID/SECRET.");
    }
    const { seller, payable, discount } = await this.prepareCheckout(userId, planKey, tier, couponCode);
    if (payable < 1) {
      // Fully discounted → nothing to pay; activate immediately.
      const sub = await this.activate(seller.id, seller.email, seller.name, planKey, tier, payable, discount, couponCode ?? null, "free", null);
      return { free: true, subscription: sub, access: await this.access(seller.id) };
    }
    const rzp = await this.razorpay.createOrder(payable, `sub_${seller.id.slice(0, 8)}_${Date.now()}`, {
      sellerId: seller.id,
      planKey,
      tier,
    });
    await this.prisma.subscriptionPayment.create({
      data: {
        sellerId: seller.id,
        planKey,
        tier,
        provider: "razorpay",
        razorpayOrderId: rzp.id,
        amount: payable,
        discount,
        couponCode: couponCode?.trim()?.toUpperCase() ?? null,
        status: "created",
      },
    });
    return {
      free: false,
      keyId: this.razorpay.publicKeyId,
      razorpayOrderId: rzp.id,
      amount: payable,
      amountPaise: rzp.amount,
      currency: rzp.currency,
      planKey,
      tier,
    };
  }

  /** Step 2 (real gateway) — verify signature and activate the subscription. */
  async verifyCheckout(
    userId: string,
    dto: { razorpayOrderId: string; razorpayPaymentId: string; razorpaySignature: string },
  ) {
    const ok = this.razorpay.verifySignature(dto.razorpayOrderId, dto.razorpayPaymentId, dto.razorpaySignature);
    if (!ok) throw new HttpException("Payment verification failed.", HttpStatus.PAYMENT_REQUIRED);
    const pending = await this.prisma.subscriptionPayment.findFirst({
      where: { razorpayOrderId: dto.razorpayOrderId },
    });
    if (!pending) throw new NotFoundException("Pending payment not found");
    const seller = await this.resolveSeller(userId);
    if (pending.sellerId !== seller.id) throw new ForbiddenException("Not your payment");

    const sub = await this.completePending(pending.id, dto.razorpayPaymentId);
    return { ok: true, subscription: sub, access: await this.access(seller.id) };
  }

  /** Webhook path — complete a pending subscription payment by razorpay order id (idempotent). */
  async markPaidByRazorpayOrderId(razorpayOrderId: string, paymentId: string) {
    const pending = await this.prisma.subscriptionPayment.findFirst({ where: { razorpayOrderId } });
    if (!pending || pending.status === "paid") return;
    await this.completePending(pending.id, paymentId);
  }

  /** Finalize a pending razorpay payment: mark paid + activate the subscription. */
  private async completePending(paymentId: string, providerRef: string) {
    const pending = await this.prisma.subscriptionPayment.findUnique({ where: { id: paymentId } });
    if (!pending) throw new NotFoundException("Payment not found");
    if (pending.status === "paid") {
      return this.prisma.sellerSubscription.findFirst({
        where: { sellerId: pending.sellerId, planKey: pending.planKey, paymentId: pending.id },
      });
    }
    const method = (await this.razorpay.fetchPayment(providerRef))?.method ?? null;
    // Atomically claim this payment (not-paid → paid) so a concurrent verify + webhook
    // can never both activate the subscription. Only the winning caller proceeds.
    const claimed = await this.prisma.subscriptionPayment.updateMany({
      where: { id: pending.id, status: { not: "paid" } },
      data: { status: "paid", providerRef, method },
    });
    if (claimed.count === 0) {
      return this.prisma.sellerSubscription.findFirst({
        where: { sellerId: pending.sellerId, planKey: pending.planKey, paymentId: pending.id },
      });
    }
    const seller = await this.prisma.seller.findUnique({ where: { id: pending.sellerId } });
    // Redeem the coupon now that money actually moved.
    if (pending.couponCode) {
      await this.coupons
        .redeem(pending.couponCode, pending.amount + pending.discount, 1, { scope: "subscriptions", planKey: pending.planKey })
        .catch(() => undefined);
    }
    return this.activate(
      pending.sellerId,
      seller?.email ?? null,
      seller?.name ?? "Seller",
      pending.planKey,
      pending.tier,
      pending.amount,
      pending.discount,
      pending.couponCode,
      "paid",
      pending.id,
    );
  }

  /**
   * Mock/instant checkout — kept for when Razorpay isn't configured so the demo
   * still works end to end. Charges the mock provider and activates immediately.
   */
  async checkout(userId: string, planKey: string, tier: string, couponCode?: string) {
    // Instant/mock checkout activates a plan without a verified payment — a dev/demo
    // convenience only. In production sellers must pay via Razorpay (init → verify).
    if (process.env.NODE_ENV === "production") {
      throw new ForbiddenException(
        "Instant checkout is disabled in production — use Razorpay checkout (init/verify).",
      );
    }
    const { seller, payable, discount } = await this.prepareCheckout(userId, planKey, tier, couponCode);
    let appliedCoupon: string | null = null;
    if (couponCode?.trim()) {
      const q = await this.coupons.redeem(couponCode, payable + discount, 1, { scope: "subscriptions", planKey });
      appliedCoupon = q.valid ? q.code : null;
    }

    const result = await this.payments.charge({
      sellerId: seller.id,
      planKey,
      tier,
      amount: payable,
      couponCode: appliedCoupon,
    });
    if (result.status === "failed") {
      throw new HttpException("Payment failed. Please try again.", HttpStatus.PAYMENT_REQUIRED);
    }

    const payment = await this.prisma.subscriptionPayment.create({
      data: {
        sellerId: seller.id,
        planKey,
        tier,
        provider: result.provider,
        providerRef: result.providerRef ?? null,
        amount: payable,
        discount,
        couponCode: appliedCoupon,
        status: result.status === "paid" ? "paid" : "created",
      },
    });

    const sub = await this.activate(
      seller.id,
      seller.email,
      seller.name,
      planKey,
      tier,
      payable,
      discount,
      appliedCoupon,
      result.provider,
      payment.id,
    );
    return { subscription: sub, payment, access: await this.access(seller.id) };
  }

  /**
   * Activate (or renew) a seller's plan. Extends from the later of now / current
   * expiry so renewals stack, records an audit entry, and pushes a realtime
   * `payment:success` event so the seller's UI flips to Active instantly.
   */
  private async activate(
    sellerId: string,
    sellerEmail: string | null,
    sellerName: string,
    planKey: string,
    tier: string,
    payable: number,
    discount: number,
    couponCode: string | null,
    via: string,
    paymentId: string | null,
  ) {
    const months = TIER_MONTHS[tier] ?? 12;
    const existing = await this.activeSub(sellerId, planKey);
    const base = existing && existing.expiresAt > new Date() ? existing.expiresAt : new Date();
    const expiresAt = this.addMonths(base, months);

    const sub = await this.prisma.sellerSubscription.create({
      data: {
        sellerId,
        planKey,
        tier,
        status: "active",
        expiresAt,
        amountPaid: payable,
        couponCode,
        paymentId,
      },
    });

    await this.audit.record({
      actor: { id: sellerId, email: sellerEmail, role: "seller" },
      action: "subscription.activate",
      entity: "SellerSubscription",
      entityId: sub.id,
      summary: `${sellerName} subscribed to ${planKey} (${tier}) via ${via}`,
      meta: { planKey, tier, payable, discount, couponCode },
    });

    // Realtime: flip the seller's UI to "Active" the instant payment lands.
    const seller = await this.prisma.seller.findUnique({ where: { id: sellerId }, select: { userId: true } });
    if (seller) {
      this.realtime.toUser(seller.userId, "payment:success", {
        kind: "subscription",
        planKey,
        tier,
        expiresAt,
      });
    }
    return sub;
  }

  // ── Seller self-service ──

  async mine(userId: string) {
    const seller = await this.resolveSeller(userId);
    const subs = await this.prisma.sellerSubscription.findMany({
      where: { sellerId: seller.id },
      orderBy: { createdAt: "desc" },
    });
    return { access: await this.access(seller.id), subscriptions: subs };
  }

  // ── Access checks (used by gating across the app) ──

  /** Active, non-expired subscription for a plan, or null. */
  private async activeSub(sellerId: string, planKey: string) {
    return this.prisma.sellerSubscription.findFirst({
      where: { sellerId, planKey, status: "active", expiresAt: { gt: new Date() } },
      orderBy: { expiresAt: "desc" },
    });
  }

  async access(sellerId: string): Promise<PlanAccess> {
    const [biz, ai] = await Promise.all([
      this.activeSub(sellerId, "business_seller"),
      this.activeSub(sellerId, "ai_cogni"),
    ]);
    return {
      businessSeller: !!biz,
      aiCogni: !!ai,
      businessExpiresAt: biz?.expiresAt ?? null,
      aiExpiresAt: ai?.expiresAt ?? null,
    };
  }

  /** Throws 402 unless the seller may publish/sell (Business Seller plan). */
  async requireBusinessSeller(sellerId: string) {
    if (!(await this.settings.toggle("subscriptions_enabled")).enabled) return; // gating off
    const plan = await this.prisma.subscriptionPlan.findUnique({ where: { key: "business_seller" } });
    if (!plan || !plan.enabled || !plan.required) return; // not enforced
    if (!(await this.activeSub(sellerId, "business_seller"))) {
      throw new HttpException(
        "A Business Seller subscription is required to publish and sell products.",
        HttpStatus.PAYMENT_REQUIRED,
      );
    }
  }

  /** Throws 402 unless the seller may use AI tools (AI Cogni plan). */
  async requireAiCogni(sellerId: string) {
    if (!(await this.settings.toggle("ai_gating_enabled")).enabled) return; // gating off
    const plan = await this.prisma.subscriptionPlan.findUnique({ where: { key: "ai_cogni" } });
    if (!plan || !plan.enabled) return; // plan disabled → don't lock anyone out
    if (!(await this.activeSub(sellerId, "ai_cogni"))) {
      throw new HttpException(
        "An AI Cogni subscription is required to use the AI seller tools.",
        HttpStatus.PAYMENT_REQUIRED,
      );
    }
  }

  // ── helpers ──

  private async resolveSeller(userId: string) {
    const seller = await this.prisma.seller.findUnique({ where: { userId } });
    if (!seller) throw new NotFoundException("No seller profile linked to this account");
    return seller;
  }

  private shapePlan(p: SubscriptionPlan) {
    let features: string[] = [];
    try {
      features = JSON.parse(p.features) as string[];
    } catch {
      features = [];
    }
    return {
      key: p.key,
      name: p.name,
      description: p.description,
      priceMonthly: p.priceMonthly,
      priceHalf: p.priceHalf,
      priceYearly: p.priceYearly,
      features,
      enabled: p.enabled,
      required: p.required,
    };
  }

  private addMonths(date: Date, months: number): Date {
    const d = new Date(date);
    const targetMonth = d.getMonth() + months;
    d.setMonth(targetMonth);
    // If the day rolled over (e.g. Jan 31 + 1mo → Mar 3), clamp to the last valid
    // day of the intended month so subscription periods aren't silently extended.
    if (d.getMonth() !== (((targetMonth % 12) + 12) % 12)) d.setDate(0);
    return d;
  }
}
