import { Injectable, NotFoundException } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { AuditService } from "../audit/audit.service";
import { PrismaService } from "../prisma/prisma.service";
import type { Actor } from "../catalog/catalog.service";
import type {
  CreateAdDto,
  CreateBannerDto,
  UpdateAdDto,
  UpdateBannerDto,
  UpsertFlagDto,
} from "./dto";

@Injectable()
export class CmsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  // ── Advertisements (8-column grid, admin-controlled) ──
  listAds(placement?: string, activeOnly?: boolean) {
    const where: Prisma.AdWhereInput = {};
    if (placement) where.placement = placement;
    if (activeOnly) where.active = true;
    return this.prisma.ad.findMany({ where, orderBy: [{ column: "asc" }, { sortOrder: "asc" }] });
  }
  createAd(dto: CreateAdDto) {
    return this.prisma.ad.create({ data: dto });
  }
  updateAd(id: string, dto: UpdateAdDto) {
    return this.prisma.ad.update({ where: { id }, data: dto });
  }
  deleteAd(id: string) {
    return this.prisma.ad.delete({ where: { id } });
  }

  // ── Banners (hero/strip, optional schedule window) ──
  listBanners(placement?: string, activeOnly?: boolean) {
    const where: Prisma.BannerWhereInput = {};
    if (placement) where.placement = placement;
    if (activeOnly) {
      const now = new Date();
      where.active = true;
      where.AND = [
        { OR: [{ startsAt: null }, { startsAt: { lte: now } }] },
        { OR: [{ endsAt: null }, { endsAt: { gte: now } }] },
      ];
    }
    return this.prisma.banner.findMany({
      where,
      orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
    });
  }
  async createBanner(dto: CreateBannerDto, actor?: Actor) {
    const created = await this.prisma.banner.create({ data: this.bannerData(dto) });
    await this.auditContent(actor, "banner.create", "Banner", created.id, `Created banner "${created.title}"`);
    return created;
  }
  updateBanner(id: string, dto: UpdateBannerDto) {
    return this.prisma.banner.update({ where: { id }, data: this.bannerData(dto) });
  }
  async deleteBanner(id: string, actor?: Actor) {
    const deleted = await this.prisma.banner.delete({ where: { id } });
    await this.auditContent(actor, "banner.delete", "Banner", id, `Deleted banner "${deleted.title}"`);
    return deleted;
  }

  // ── Feature flags / remote config ──
  listFlags() {
    return this.prisma.featureFlag.findMany({ orderBy: { key: "asc" } });
  }
  upsertFlag(dto: UpsertFlagDto) {
    return this.prisma.featureFlag.upsert({
      where: { key: dto.key },
      update: { enabled: dto.enabled ?? false, description: dto.description },
      create: { key: dto.key, enabled: dto.enabled ?? false, description: dto.description },
    });
  }
  setFlag(id: string, enabled: boolean) {
    return this.prisma.featureFlag.update({ where: { id }, data: { enabled } });
  }
  deleteFlag(id: string) {
    return this.prisma.featureFlag.delete({ where: { id } });
  }

  // ── Review moderation queue ──
  async moderationReviews(filter: "pending" | "flagged" | "all" = "pending") {
    const where: Prisma.ReviewWhereInput =
      filter === "flagged" ? { flagged: true } : filter === "all" ? {} : { status: "pending" };
    const rows = await this.prisma.review.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: 200,
      include: {
        user: { select: { name: true, email: true } },
        product: { select: { title: true, slug: true } },
      },
    });
    return rows.map((r) => ({
      id: r.id,
      productTitle: r.product.title,
      productSlug: r.product.slug,
      author: r.user.name,
      authorEmail: r.user.email,
      rating: r.rating,
      title: r.title,
      body: r.body,
      status: r.status,
      flagged: r.flagged,
      flagReason: r.flagReason,
      reports: r.reports,
      createdAt: r.createdAt,
    }));
  }

  async moderationStats() {
    const [pending, flagged] = await Promise.all([
      this.prisma.review.count({ where: { status: "pending" } }),
      this.prisma.review.count({ where: { flagged: true } }),
    ]);
    return { pending, flagged };
  }

  async moderateReview(id: string, status: string, actor?: Actor, ip?: string | null) {
    const review = await this.prisma.review.findUnique({ where: { id } });
    if (!review) throw new NotFoundException("Review not found");
    await this.prisma.review.update({
      where: { id },
      // Clearing the flag removes it from the queue once a decision is made.
      data: { status, flagged: false },
    });
    // Ratings are live data: every moderation decision re-derives the product's
    // (and its seller's) rating from the approved reviews that actually exist.
    await this.recomputeRatings(review.productId);
    await this.audit.record({
      actor: actor ? { id: actor.sub, email: actor.email, role: actor.role } : null,
      action: `review.${status}`,
      entity: "Review",
      entityId: id,
      summary: `Review ${status}`,
      meta: { productId: review.productId, rating: review.rating },
      ip,
    });
    return { ok: true, status };
  }

  private async recomputeRatings(productId: string) {
    const agg = await this.prisma.review.aggregate({
      _avg: { rating: true },
      _count: { _all: true },
      where: { productId, status: "approved" },
    });
    const count = agg._count._all;
    const product = await this.prisma.product.update({
      where: { id: productId },
      data: {
        rating: count > 0 ? Math.round((agg._avg.rating ?? 0) * 10) / 10 : 0,
        ratingCount: count,
      },
      select: { sellerId: true },
    });
    if (product.sellerId) {
      const sellerAgg = await this.prisma.review.aggregate({
        _avg: { rating: true },
        _count: { _all: true },
        where: { status: "approved", product: { sellerId: product.sellerId } },
      });
      await this.prisma.seller.update({
        where: { id: product.sellerId },
        data: {
          rating:
            sellerAgg._count._all > 0
              ? Math.round((sellerAgg._avg.rating ?? 0) * 10) / 10
              : 0,
        },
      });
    }
  }

  // ── Audit trail (admin read) ──
  listAudit(entity?: string, limit?: number) {
    return this.audit.list({ entity, limit });
  }

  // ── Master control center: unified entity counts + scheduler windows ──
  async controlCenter() {
    const [
      products,
      categories,
      sellers,
      users,
      orders,
      reviews,
      ads,
      banners,
      flags,
      coupons,
      notifications,
      templates,
      complaints,
      invoices,
    ] = await Promise.all([
      this.prisma.product.count(),
      this.prisma.category.count(),
      this.prisma.seller.count(),
      this.prisma.user.count(),
      this.prisma.order.count(),
      this.prisma.review.count(),
      this.prisma.ad.count(),
      this.prisma.banner.count(),
      this.prisma.featureFlag.count(),
      this.prisma.coupon.count(),
      this.prisma.notification.count(),
      this.prisma.notificationTemplate.count(),
      this.prisma.complaint.count(),
      this.prisma.invoice.count(),
    ]);

    const now = new Date();
    // Anything with a schedule window — banners + coupons — for the timeline view.
    const [schedBanners, schedCoupons] = await Promise.all([
      this.prisma.banner.findMany({
        where: { OR: [{ startsAt: { not: null } }, { endsAt: { not: null } }] },
        orderBy: { startsAt: "asc" },
      }),
      this.prisma.coupon.findMany({
        where: { OR: [{ startsAt: { not: null } }, { endsAt: { not: null } }] },
        orderBy: { startsAt: "asc" },
      }),
    ]);

    const phase = (startsAt: Date | null, endsAt: Date | null): "active" | "upcoming" | "expired" => {
      if (startsAt && startsAt > now) return "upcoming";
      if (endsAt && endsAt < now) return "expired";
      return "active";
    };
    const scheduled = [
      ...schedBanners.map((b) => ({
        id: b.id,
        kind: "banner" as const,
        label: b.title,
        active: b.active,
        startsAt: b.startsAt,
        endsAt: b.endsAt,
        phase: phase(b.startsAt, b.endsAt),
      })),
      ...schedCoupons.map((c) => ({
        id: c.id,
        kind: "coupon" as const,
        label: c.code,
        active: c.active,
        startsAt: c.startsAt,
        endsAt: c.endsAt,
        phase: phase(c.startsAt, c.endsAt),
      })),
    ];

    return {
      counts: {
        products,
        categories,
        sellers,
        users,
        orders,
        reviews,
        ads,
        banners,
        flags,
        coupons,
        notifications,
        templates,
        complaints,
        invoices,
      },
      scheduled,
    };
  }

  // ── helpers ──
  private bannerData(dto: CreateBannerDto | UpdateBannerDto): Prisma.BannerUncheckedCreateInput {
    const data = { ...dto } as Record<string, unknown>;
    if (dto.startsAt !== undefined) data.startsAt = dto.startsAt ? new Date(dto.startsAt) : null;
    if (dto.endsAt !== undefined) data.endsAt = dto.endsAt ? new Date(dto.endsAt) : null;
    return data as Prisma.BannerUncheckedCreateInput;
  }

  private auditContent(
    actor: Actor | undefined,
    action: string,
    entity: string,
    entityId: string,
    summary: string,
  ) {
    return this.audit.record({
      actor: actor ? { id: actor.sub, email: actor.email, role: actor.role } : null,
      action,
      entity,
      entityId,
      summary,
    });
  }
}
