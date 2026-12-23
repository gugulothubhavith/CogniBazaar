import { Injectable, NotFoundException } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import type {
  CreateCampaignDto,
  CreateVariantDto,
  ScheduleCampaignDto,
  TrackCampaignDto,
  UpdateCampaignDto,
  UpdateVariantDto,
} from "./dto";

// Always pull variants alongside a campaign.
const withVariants = { variants: true } satisfies Prisma.CampaignInclude;

@Injectable()
export class CampaignsService {
  constructor(private readonly prisma: PrismaService) {}

  // ── Admin CRUD ──
  list(type?: string, status?: string) {
    return this.prisma.campaign.findMany({
      where: { ...(type ? { type } : {}), ...(status ? { status } : {}) },
      orderBy: [{ priority: "desc" }, { createdAt: "desc" }],
      include: withVariants,
    });
  }

  async get(id: string) {
    const campaign = await this.prisma.campaign.findUnique({
      where: { id },
      include: withVariants,
    });
    if (!campaign) throw new NotFoundException("Campaign not found");
    return campaign;
  }

  create(dto: CreateCampaignDto) {
    return this.prisma.campaign.create({
      data: this.data(dto) as Prisma.CampaignUncheckedCreateInput,
      include: withVariants,
    });
  }

  update(id: string, dto: UpdateCampaignDto) {
    return this.prisma.campaign.update({
      where: { id },
      data: this.data(dto) as Prisma.CampaignUncheckedUpdateInput,
      include: withVariants,
    });
  }

  remove(id: string) {
    return this.prisma.campaign.delete({ where: { id } });
  }

  // ── Public — live banners for the storefront ──
  async active(placement?: string, device?: string, region?: string) {
    const now = new Date();
    const rows = await this.prisma.campaign.findMany({
      where: {
        status: "active",
        ...(placement ? { placement } : {}),
        AND: [
          { OR: [{ startsAt: null }, { startsAt: { lte: now } }] },
          { OR: [{ endsAt: null }, { endsAt: { gte: now } }] },
        ],
      },
      orderBy: [{ priority: "desc" }, { createdAt: "desc" }],
      include: withVariants,
    });
    // CSV targeting can't run in SQLite — filter in memory (empty CSV = everyone).
    return rows.filter(
      (c) => this.csvMatch(c.devices, device) && this.csvMatch(c.regions, region),
    );
  }

  // ── Lifecycle transitions ──
  async duplicate(id: string) {
    const src = await this.get(id);
    return this.prisma.campaign.create({
      data: {
        name: `${src.name} (copy)`,
        type: src.type,
        bannerType: src.bannerType,
        status: "draft",
        headline: src.headline,
        subheadline: src.subheadline,
        image: src.image,
        videoUrl: src.videoUrl,
        ctaLabel: src.ctaLabel,
        ctaHref: src.ctaHref,
        gradient: src.gradient,
        placement: src.placement,
        priority: src.priority,
        regions: src.regions,
        segments: src.segments,
        categories: src.categories,
        devices: src.devices,
        sellerId: src.sellerId,
        brand: src.brand,
        productIds: src.productIds,
        countdownTo: src.countdownTo,
        budget: src.budget,
        abEnabled: src.abEnabled,
        startsAt: src.startsAt,
        endsAt: src.endsAt,
        // Metrics reset for the fresh copy.
        impressions: 0,
        clicks: 0,
        conversions: 0,
        revenue: 0,
        variants: {
          create: src.variants.map((v) => ({
            label: v.label,
            headline: v.headline,
            image: v.image,
            ctaLabel: v.ctaLabel,
            weight: v.weight,
            impressions: 0,
            clicks: 0,
            conversions: 0,
            revenue: 0,
          })),
        },
      },
      include: withVariants,
    });
  }

  setStatus(id: string, status: string) {
    return this.prisma.campaign.update({ where: { id }, data: { status }, include: withVariants });
  }

  pause(id: string) {
    return this.setStatus(id, "paused");
  }

  resume(id: string) {
    return this.setStatus(id, "active");
  }

  archive(id: string) {
    return this.setStatus(id, "archived");
  }

  approve(id: string, approvedBy?: string) {
    return this.prisma.campaign.update({
      where: { id },
      data: { status: "approved", approvedBy: approvedBy ?? null },
      include: withVariants,
    });
  }

  reject(id: string, reason: string) {
    return this.prisma.campaign.update({
      where: { id },
      data: { status: "rejected", rejectReason: reason },
      include: withVariants,
    });
  }

  schedule(id: string, dto: ScheduleCampaignDto) {
    return this.prisma.campaign.update({
      where: { id },
      data: {
        status: "scheduled",
        startsAt: this.date(dto.startsAt),
        endsAt: this.date(dto.endsAt),
      },
      include: withVariants,
    });
  }

  // ── Public — tracking beacon ──
  async track(id: string, dto: TrackCampaignDto) {
    const field = this.eventField(dto.event); // impressions | clicks | conversions
    const isConversion = dto.event === "conversion";
    const revenue = isConversion ? (dto.revenue ?? 0) : 0;

    await this.prisma.campaign.update({
      where: { id },
      data: { [field]: { increment: 1 }, ...(revenue ? { revenue: { increment: revenue } } : {}) },
    });

    if (dto.variantId) {
      await this.prisma.campaignVariant.update({
        where: { id: dto.variantId },
        data: {
          [field]: { increment: 1 },
          ...(revenue ? { revenue: { increment: revenue } } : {}),
        },
      });
    }
    return { ok: true };
  }

  // ── Analytics rollup ──
  async analytics(id: string) {
    const c = await this.get(id);
    return {
      impressions: c.impressions,
      clicks: c.clicks,
      conversions: c.conversions,
      revenue: c.revenue,
      ctr: this.ctr(c.clicks, c.impressions),
      conversionRate: this.rate(c.conversions, c.clicks),
      revenuePerImpression: this.rate2(c.revenue, c.impressions),
      variants: c.variants.map((v) => ({
        label: v.label,
        impressions: v.impressions,
        clicks: v.clicks,
        conversions: v.conversions,
        revenue: v.revenue,
        ctr: this.ctr(v.clicks, v.impressions),
      })),
    };
  }

  // ── Variants ──
  create_variant(campaignId: string, dto: CreateVariantDto) {
    return this.prisma.campaignVariant.create({
      data: {
        campaignId,
        label: dto.label ?? "A",
        headline: dto.headline,
        image: dto.image,
        ctaLabel: dto.ctaLabel,
        weight: dto.weight ?? 50,
      },
    });
  }

  update_variant(variantId: string, dto: UpdateVariantDto) {
    return this.prisma.campaignVariant.update({ where: { id: variantId }, data: { ...dto } });
  }

  remove_variant(variantId: string) {
    return this.prisma.campaignVariant.delete({ where: { id: variantId } });
  }

  // ── helpers ──
  /** Map a DTO to Prisma data, converting ISO date strings → Date (null when empty). */
  private data(dto: CreateCampaignDto | UpdateCampaignDto) {
    const data: Record<string, unknown> = { ...dto };
    if (dto.countdownTo !== undefined) data.countdownTo = this.date(dto.countdownTo);
    if (dto.startsAt !== undefined) data.startsAt = this.date(dto.startsAt);
    if (dto.endsAt !== undefined) data.endsAt = this.date(dto.endsAt);
    return data;
  }

  /** ISO string → Date, or null for empty/undefined. */
  private date(value?: string | null) {
    return value ? new Date(value) : null;
  }

  /** True if the CSV target matches `value` — empty CSV (or no value) means everyone. */
  private csvMatch(csv: string, value?: string) {
    if (!value || !csv.trim()) return true;
    return csv
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)
      .includes(value);
  }

  /** Track event → campaign counter column. */
  private eventField(event: string): "impressions" | "clicks" | "conversions" {
    if (event === "click") return "clicks";
    if (event === "conversion") return "conversions";
    return "impressions";
  }

  /** Click-through rate as a percentage, 2dp (0 when no impressions). */
  private ctr(clicks: number, impressions: number) {
    return impressions ? Math.round((clicks / impressions) * 10000) / 100 : 0;
  }

  /** Generic ratio as a percentage, 2dp (0 when denominator is 0). */
  private rate(numerator: number, denominator: number) {
    return denominator ? Math.round((numerator / denominator) * 10000) / 100 : 0;
  }

  /** Generic raw ratio, 4dp (0 when denominator is 0). */
  private rate2(numerator: number, denominator: number) {
    return denominator ? Math.round((numerator / denominator) * 10000) / 10000 : 0;
  }
}
