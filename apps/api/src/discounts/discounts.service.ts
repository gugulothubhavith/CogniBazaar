import { Injectable, NotFoundException } from "@nestjs/common";
import { type Discount, Prisma } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import type { CreateDiscountDto, UpdateDiscountDto } from "./dto";

/** Product context the resolve engine matches discounts against. */
export type DiscountContext = {
  categorySlug?: string;
  brand?: string;
  sellerId?: string;
  productId?: string;
  price: number;
  qty: number;
};

export type ResolveResult = {
  originalPrice: number;
  finalPrice: number;
  totalDiscount: number;
  applied: { id: string; name: string; scope: string; type: string; value: number }[];
};

// scopes that auto-apply like global (no target matching)
const AUTO_SCOPES = new Set(["global", "time_based", "dynamic", "ai", "clearance", "demand"]);

@Injectable()
export class DiscountsService {
  constructor(private readonly prisma: PrismaService) {}

  // ── Admin ──
  list(scope?: string) {
    return this.prisma.discount.findMany({
      where: scope ? { scope } : undefined,
      orderBy: [{ priority: "desc" }, { createdAt: "desc" }],
    });
  }

  create(dto: CreateDiscountDto) {
    return this.prisma.discount.create({
      data: this.data(dto) as Prisma.DiscountUncheckedCreateInput,
    });
  }

  update(id: string, dto: UpdateDiscountDto) {
    return this.prisma.discount.update({
      where: { id },
      data: this.data(dto) as Prisma.DiscountUncheckedUpdateInput,
    });
  }

  remove(id: string) {
    return this.prisma.discount.delete({ where: { id } });
  }

  async toggle(id: string) {
    const d = await this.prisma.discount.findUnique({ where: { id } });
    if (!d) throw new NotFoundException("Discount not found");
    return this.prisma.discount.update({ where: { id }, data: { active: !d.active } });
  }

  // ── Public — the engine ──
  async resolve(ctx: DiscountContext): Promise<ResolveResult> {
    const now = new Date();
    const all = await this.prisma.discount.findMany({ where: { active: true } });

    // keep discounts in-window, qty-eligible, and matching the product context
    const applicable = all
      .filter(
        (d) =>
          (!d.startsAt || d.startsAt <= now) &&
          (!d.endsAt || d.endsAt >= now) &&
          ctx.qty >= d.minQty &&
          matches(d, ctx),
      )
      .sort((a, b) => b.priority - a.priority || b.createdAt.getTime() - a.createdAt.getTime());

    return computePrice(ctx.price, applicable);
  }

  // ── helpers ──
  private data(dto: CreateDiscountDto | UpdateDiscountDto) {
    const data: Record<string, unknown> = { ...dto };
    if (dto.startsAt !== undefined) data.startsAt = dto.startsAt ? new Date(dto.startsAt) : null;
    if (dto.endsAt !== undefined) data.endsAt = dto.endsAt ? new Date(dto.endsAt) : null;
    return data;
  }
}

// ── pure functions ──

/** Does a discount's scope+target match the given product context? */
function matches(d: Discount, ctx: DiscountContext): boolean {
  if (AUTO_SCOPES.has(d.scope)) return true;
  switch (d.scope) {
    case "category":
      return !!ctx.categorySlug && d.target === ctx.categorySlug;
    case "brand":
      return !!ctx.brand && d.target === ctx.brand;
    case "seller":
      return !!ctx.sellerId && d.target === ctx.sellerId;
    case "product":
      return !!ctx.productId && d.target === ctx.productId;
    default:
      return false;
  }
}

/** Apply one discount to a running price; returns the ₹ amount taken off. */
function applyOne(price: number, d: Discount): number {
  if (d.type === "fixed") return Math.min(d.value, price);
  // percent, optionally capped — round to whole ₹ so stacked discounts don't drift.
  const raw = (price * d.value) / 100;
  return Math.round(d.maxDiscount != null ? Math.min(raw, d.maxDiscount) : raw);
}

/**
 * Highest-priority discount wins. If it (and the next ones) are stackable,
 * stack them sequentially. finalPrice clamped >= 0.
 */
function computePrice(originalPrice: number, sorted: Discount[]): ResolveResult {
  const applied: ResolveResult["applied"] = [];
  let price = originalPrice;

  for (let i = 0; i < sorted.length; i++) {
    const d = sorted[i];
    // first discount always applies; later ones only if both it and the chain stack
    if (i > 0 && (!d.stackable || !sorted[i - 1].stackable)) break;

    const cut = applyOne(price, d);
    price = Math.max(0, price - cut);
    applied.push({ id: d.id, name: d.name, scope: d.scope, type: d.type, value: d.value });

    if (!d.stackable) break; // non-stackable closes the chain
  }

  const finalPrice = Math.max(0, price);
  return {
    originalPrice,
    finalPrice,
    totalDiscount: originalPrice - finalPrice,
    applied,
  };
}
