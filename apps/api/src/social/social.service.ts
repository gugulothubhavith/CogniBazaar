import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { leadImage } from "../catalog/product-images";
import { PrismaService } from "../prisma/prisma.service";
import type {
  CreateCollectionDto,
  FollowDto,
  UpdateCollectionDto,
} from "./dto";

// Product card shape returned to the storefront.
type ProductCard = {
  id: string;
  slug: string;
  title: string;
  brand: string;
  emoji: string;
  /** Lead photo, already resolved. Null only when nothing can be derived. */
  image: string | null;
  categorySlug: string;
  price: number;
  mrp: number;
  rating: number;
};

/**
 * `images`, `categorySlug`, `subcategory` and `variants` are selected purely to
 * feed leadImage() — a collection card that shipped only the emoji left the
 * storefront with nothing to render but a glyph, including once the shopper
 * moved the item into their basket.
 */
const CARD_SELECT = {
  id: true,
  slug: true,
  title: true,
  brand: true,
  emoji: true,
  price: true,
  mrp: true,
  rating: true,
  images: true,
  categorySlug: true,
  subcategory: true,
  variants: true,
} as const;

@Injectable()
export class SocialService {
  constructor(private readonly prisma: PrismaService) {}

  // ── CSV helpers for productIds ──
  private parseIds(csv: string | null | undefined): string[] {
    if (!csv) return [];
    return csv
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
  }

  private serializeIds(ids: string[] | undefined): string {
    if (!ids?.length) return "";
    // de-dupe while preserving order
    return [...new Set(ids.map((s) => s.trim()).filter(Boolean))].join(",");
  }

  private slugify(name: string): string {
    return (
      name
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, 60) || "collection"
    );
  }

  private async uniqueSlug(base: string): Promise<string> {
    let slug = base;
    let n = 1;
    // suffix on conflict: base, base-2, base-3, …
    while (await this.prisma.collection.findUnique({ where: { slug } })) {
      n += 1;
      slug = `${base}-${n}`;
    }
    return slug;
  }

  // ── Follow graph ──
  async toggleFollow(userId: string, dto: FollowDto) {
    const existing = await this.prisma.follow.findUnique({
      where: {
        userId_kind_targetId: {
          userId,
          kind: dto.kind,
          targetId: dto.targetId,
        },
      },
    });
    if (existing) {
      await this.prisma.follow.delete({ where: { id: existing.id } });
      return { following: false };
    }
    await this.prisma.follow.create({
      data: {
        userId,
        kind: dto.kind,
        targetId: dto.targetId,
        targetName: dto.targetName ?? null,
      },
    });
    return { following: true };
  }

  async myFollows(userId: string) {
    const follows = await this.prisma.follow.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
    });
    const grouped: Record<string, typeof follows> = {
      seller: [],
      brand: [],
      creator: [],
    };
    for (const f of follows) {
      (grouped[f.kind] ??= []).push(f);
    }
    return { total: follows.length, items: follows, grouped };
  }

  async checkFollow(userId: string, kind: string, targetId: string) {
    const existing = await this.prisma.follow.findUnique({
      where: { userId_kind_targetId: { userId, kind, targetId } },
    });
    return { following: !!existing };
  }

  // ── Collections ──
  async myCollections(userId: string) {
    const collections = await this.prisma.collection.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
    });
    return collections.map((c) => ({
      ...c,
      productIds: this.parseIds(c.productIds),
      itemCount: this.parseIds(c.productIds).length,
    }));
  }

  async createCollection(userId: string, dto: CreateCollectionDto) {
    const base = this.slugify(dto.name);
    const slug = await this.uniqueSlug(base);
    const created = await this.prisma.collection.create({
      data: {
        userId,
        name: dto.name,
        slug,
        productIds: this.serializeIds(dto.productIds),
      },
    });
    return {
      ...created,
      productIds: this.parseIds(created.productIds),
      itemCount: this.parseIds(created.productIds).length,
    };
  }

  async updateCollection(
    userId: string,
    id: string,
    dto: UpdateCollectionDto,
  ) {
    const existing = await this.prisma.collection.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException("Collection not found");
    if (existing.userId !== userId)
      throw new ForbiddenException("Not your collection");

    const data: {
      name?: string;
      isPublic?: boolean;
      productIds?: string;
    } = {};
    if (dto.name !== undefined) data.name = dto.name;
    if (dto.isPublic !== undefined) data.isPublic = dto.isPublic;
    if (dto.productIds !== undefined)
      data.productIds = this.serializeIds(dto.productIds);

    const updated = await this.prisma.collection.update({
      where: { id },
      data,
    });
    return {
      ...updated,
      productIds: this.parseIds(updated.productIds),
      itemCount: this.parseIds(updated.productIds).length,
    };
  }

  async deleteCollection(userId: string, id: string) {
    const existing = await this.prisma.collection.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException("Collection not found");
    if (existing.userId !== userId)
      throw new ForbiddenException("Not your collection");
    await this.prisma.collection.delete({ where: { id } });
    return { ok: true };
  }

  // Public shared view — resolves productIds CSV to product cards.
  async viewCollection(slug: string) {
    const collection = await this.prisma.collection.findUnique({
      where: { slug },
    });
    if (!collection || !collection.isPublic)
      throw new NotFoundException("Collection not found");

    const ids = this.parseIds(collection.productIds);
    let products: ProductCard[] = [];
    if (ids.length) {
      const found = await this.prisma.product.findMany({
        where: { id: { in: ids } },
        select: CARD_SELECT,
      });
      // preserve the saved order
      const byId = new Map(
        found.map((p) => [
          p.id,
          {
            id: p.id,
            slug: p.slug,
            title: p.title,
            brand: p.brand,
            emoji: p.emoji,
            image: leadImage(p),
            categorySlug: p.categorySlug,
            price: p.price,
            mrp: p.mrp,
            rating: p.rating,
          } satisfies ProductCard,
        ]),
      );
      products = ids.map((id) => byId.get(id)).filter((p): p is ProductCard => !!p);
    }

    return {
      collection: {
        id: collection.id,
        name: collection.name,
        slug: collection.slug,
        isPublic: collection.isPublic,
        createdAt: collection.createdAt,
        itemCount: products.length,
      },
      products,
    };
  }
}
