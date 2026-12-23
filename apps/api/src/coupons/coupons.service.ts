import { Injectable, NotFoundException } from "@nestjs/common";
import { type Coupon, Prisma } from "@prisma/client";
import { AuditService } from "../audit/audit.service";
import type { Actor } from "../catalog/catalog.service";
import { PrismaService } from "../prisma/prisma.service";
import type { CreateCouponDto, UpdateCouponDto } from "./dto";

export type CouponQuote = {
  valid: boolean;
  code: string;
  /** Discount applied to the subtotal, in ₹ (0 for free-shipping). */
  discount: number;
  /** True when the coupon waives shipping. */
  freeShipping: boolean;
  type: string;
  message: string;
};

@Injectable()
export class CouponsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  // ── Admin CRUD ──
  list() {
    return this.prisma.coupon.findMany({ orderBy: { createdAt: "desc" } });
  }

  async create(dto: CreateCouponDto, actor?: Actor) {
    const created = await this.prisma.coupon.create({
      data: this.data(dto, true) as Prisma.CouponUncheckedCreateInput,
    });
    await this.record(actor, "coupon.create", created.id, `Created coupon ${created.code}`);
    return created;
  }

  update(id: string, dto: UpdateCouponDto) {
    return this.prisma.coupon.update({
      where: { id },
      data: this.data(dto, false) as Prisma.CouponUncheckedUpdateInput,
    });
  }

  async remove(id: string, actor?: Actor) {
    const deleted = await this.prisma.coupon.delete({ where: { id } });
    await this.record(actor, "coupon.delete", id, `Deleted coupon ${deleted.code}`);
    return deleted;
  }

  // ── Public — validate/quote a code against a cart subtotal ──
  // `opts.scope` restricts redemption to "orders" (cart) or "subscriptions"
  // (seller plan checkout); `opts.planKey` pins a subscription coupon to a plan.
  async validate(
    rawCode: string,
    subtotal: number,
    itemCount = 0,
    opts: { scope?: "orders" | "subscriptions"; planKey?: string } = {},
  ): Promise<CouponQuote> {
    const code = rawCode.trim().toUpperCase();
    const fail = (message: string): CouponQuote => ({
      valid: false,
      code,
      discount: 0,
      freeShipping: false,
      type: "",
      message,
    });

    if (!code) return fail("Enter a coupon code.");
    const coupon = await this.prisma.coupon.findFirst({ where: { code } });
    if (!coupon) return fail("That code isn't valid.");
    if (!coupon.active) return fail("This coupon is no longer active.");

    // Scope check: a code only works in the context it was scoped to.
    const scope = opts.scope ?? "orders";
    const applicableTo = coupon.applicableTo ?? "orders";
    if (applicableTo !== "both" && applicableTo !== scope) {
      return fail(
        scope === "subscriptions"
          ? "This code can't be used for subscriptions."
          : "This code can't be used at checkout.",
      );
    }
    if (scope === "subscriptions" && coupon.planKey && opts.planKey && coupon.planKey !== opts.planKey) {
      return fail("This code doesn't apply to the selected plan.");
    }

    const now = new Date();
    if (coupon.startsAt && coupon.startsAt > now) return fail("This coupon isn't active yet.");
    if (coupon.endsAt && coupon.endsAt < now) return fail("This coupon has expired.");
    if (coupon.usageLimit != null && coupon.usedCount >= coupon.usageLimit)
      return fail("This coupon has been fully redeemed.");
    if (subtotal < coupon.minSubtotal)
      return fail(`Spend ₹${coupon.minSubtotal.toLocaleString("en-IN")} to use this coupon.`);

    return { valid: true, code, type: coupon.type, ...this.quote(coupon, subtotal, itemCount) };
  }

  /**
   * Validate, then atomically claim one redemption. The increment is a single
   * conditional UPDATE (`usedCount < usageLimit`), so two concurrent redemptions
   * of a limited coupon can never both succeed (no check-then-act race).
   */
  async redeem(
    rawCode: string,
    subtotal: number,
    itemCount = 0,
    opts: { scope?: "orders" | "subscriptions"; planKey?: string } = {},
  ): Promise<CouponQuote> {
    const quote = await this.validate(rawCode, subtotal, itemCount, opts);
    if (!quote.valid) return quote;

    const claimed = await this.prisma.coupon.updateMany({
      where: {
        code: quote.code,
        active: true,
        // Either unlimited, or still under the usage limit — evaluated atomically.
        OR: [{ usageLimit: null }, { usedCount: { lt: this.prisma.coupon.fields.usageLimit } }],
      },
      data: { usedCount: { increment: 1 } },
    });

    if (claimed.count === 0) {
      return {
        valid: false,
        code: quote.code,
        discount: 0,
        freeShipping: false,
        type: "",
        message: "This coupon has been fully redeemed.",
      };
    }
    return quote;
  }

  // ── helpers ──
  /** Pure discount math for a valid coupon. */
  private quote(
    coupon: Coupon,
    subtotal: number,
    itemCount: number,
  ): { discount: number; freeShipping: boolean; message: string } {
    switch (coupon.type) {
      case "fixed": {
        const discount = Math.min(coupon.value, subtotal);
        return { discount, freeShipping: false, message: `₹${discount.toLocaleString("en-IN")} off applied.` };
      }
      case "free_shipping":
        return { discount: 0, freeShipping: true, message: "Free shipping applied." };
      case "bxgy": {
        const buy = coupon.buyQty ?? 1;
        const ok = itemCount >= buy;
        return ok
          ? { discount: 0, freeShipping: false, message: `Buy ${buy} get ${coupon.getQty ?? 1} — applied at checkout.` }
          : { discount: 0, freeShipping: false, message: `Add ${buy - itemCount} more item(s) to qualify.` };
      }
      default: {
        // percent
        const raw = (subtotal * coupon.value) / 100;
        const discount = Math.round(coupon.maxDiscount != null ? Math.min(raw, coupon.maxDiscount) : raw);
        return {
          discount,
          freeShipping: false,
          message: `${coupon.value}% off — you save ₹${discount.toLocaleString("en-IN")}.`,
        };
      }
    }
  }

  private data(dto: CreateCouponDto | UpdateCouponDto, isCreate: boolean) {
    const data: Record<string, unknown> = { ...dto };
    if (dto.code !== undefined) data.code = dto.code.trim().toUpperCase();
    // Money fields are integer ₹ — round any incoming decimals.
    if (dto.value !== undefined) data.value = Math.round(dto.value);
    if (dto.minSubtotal !== undefined) data.minSubtotal = Math.round(dto.minSubtotal);
    if (dto.maxDiscount !== undefined && dto.maxDiscount !== null) data.maxDiscount = Math.round(dto.maxDiscount);
    if (dto.startsAt !== undefined) data.startsAt = dto.startsAt ? new Date(dto.startsAt) : null;
    if (dto.endsAt !== undefined) data.endsAt = dto.endsAt ? new Date(dto.endsAt) : null;
    if (isCreate && data.code === undefined) throw new NotFoundException("Coupon code required");
    return data;
  }

  private record(actor: Actor | undefined, action: string, entityId: string, summary: string) {
    return this.audit.record({
      actor: actor ? { id: actor.sub, email: actor.email, role: actor.role } : null,
      action,
      entity: "Coupon",
      entityId,
      summary,
    });
  }
}
