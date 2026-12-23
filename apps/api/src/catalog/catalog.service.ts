import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { AuditService } from "../audit/audit.service";
import { EmbeddingService } from "../embedding/embedding.service";
import { PrismaService } from "../prisma/prisma.service";
import { SubscriptionsService } from "../subscriptions/subscriptions.service";
import { leadImage, resolveImages, synthesizeGallery } from "./product-images";
import type {
  CreateCategoryDto,
  CreateProductDto,
  CreateReviewDto,
  UpdateCategoryDto,
  UpdateProductDto,
} from "./dto";

export type ProductQuery = {
  category?: string;
  brand?: string;
  min?: string;
  max?: string;
  rating?: string;
  discount?: string;
  sort?: string;
  page?: string;
  limit?: string;
  q?: string;
  seller?: string;
};

export type Actor = { sub: string; role: string; email?: string };

function safeJson<T>(s: string, fallback: T): T {
  try {
    return JSON.parse(s) as T;
  } catch {
    return fallback;
  }
}

@Injectable()
export class CatalogService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly embeddings: EmbeddingService,
    private readonly audit: AuditService,
    private readonly subscriptions: SubscriptionsService,
  ) {}

  categories() {
    return this.prisma.category.findMany({
      orderBy: { name: "asc" },
      include: { _count: { select: { products: true } } },
    });
  }

  /** The signed-in user's own reviews, newest first, with the product context. */
  async myReviews(userId: string) {
    const rows = await this.prisma.review.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      include: {
        // The extra columns exist only to feed leadImage(): a review row that
        // shipped the emoji alone left the account page rendering a glyph where
        // the product's photograph belongs.
        product: {
          select: {
            id: true,
            slug: true,
            title: true,
            emoji: true,
            images: true,
            categorySlug: true,
            subcategory: true,
            variants: true,
          },
        },
      },
    });
    return rows.map((r) => ({
      ...r,
      product: {
        id: r.product.id,
        slug: r.product.slug,
        title: r.product.title,
        emoji: r.product.emoji,
        image: leadImage(r.product),
      },
    }));
  }

  /** Public storefront stats — real counts, so marketing never fabricates numbers. */
  async stats() {
    const [products, sellers, categories, ratingAgg] = await Promise.all([
      this.prisma.product.count(),
      this.prisma.seller.count({ where: { status: "approved" } }),
      this.prisma.category.count(),
      this.prisma.review.aggregate({ _avg: { rating: true }, where: { status: "approved" } }),
    ]);
    const avg = ratingAgg._avg.rating;
    return {
      products,
      sellers,
      categories,
      avgRating: avg == null ? null : Math.round(avg * 10) / 10,
    };
  }

  sellers() {
    return this.prisma.seller.findMany({
      // Public storefront only lists approved sellers.
      where: { status: "approved" },
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        slug: true,
        categorySlug: true,
        rating: true,
        gstin: true,
        status: true,
        createdAt: true,
        _count: { select: { products: true } },
      },
    });
  }

  async products(query: ProductQuery) {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(60, Number(query.limit) || 24);

    // Public storefront only shows products from approved sellers.
    const where: Prisma.ProductWhereInput = { seller: { status: "approved" } };
    if (query.category) where.categorySlug = query.category;
    if (query.seller) where.sellerId = query.seller;
    if (query.brand) where.brand = { in: query.brand.split(",").filter(Boolean) };
    // `mode: "insensitive"` because Postgres `contains` is case-sensitive by
    // default: searching "sony" returned nothing while "Sony" returned three
    // products, and nobody capitalises a search box.
    if (query.q) where.title = { contains: query.q, mode: "insensitive" };
    const min = Number(query.min) || 0;
    const max = Number(query.max) || undefined;
    where.price = max ? { gte: min, lte: max } : { gte: min };
    if (query.rating) where.rating = { gte: Number(query.rating) };

    const orderBy: Prisma.ProductOrderByWithRelationInput =
      query.sort === "price-asc"
        ? { price: "asc" }
        : query.sort === "price-desc"
          ? { price: "desc" }
          : query.sort === "rating"
            ? { rating: "desc" }
            : query.sort === "newest"
              ? { registeredAt: "desc" }
              : { ratingCount: "desc" };

    // The discount filter is derived from mrp/price and can't be pushed to SQL, so
    // that path still needs an in-memory pass; every other query paginates at the DB
    // (avoids loading the whole catalog — incl. embeddings — into memory).
    if (query.discount) {
      const d = Number(query.discount);
      const all = await this.prisma.product.findMany({
        where,
        orderBy,
        include: { seller: { select: { name: true, slug: true } } },
      });
      const filtered = all.filter((p) => p.mrp > 0 && Math.round(((p.mrp - p.price) / p.mrp) * 100) >= d);
      const start = (page - 1) * limit;
      return {
        total: filtered.length,
        page,
        limit,
        items: filtered.slice(start, start + limit).map((p) => this.shape(p)),
      };
    }

    const [total, items] = await this.prisma.$transaction([
      this.prisma.product.count({ where }),
      this.prisma.product.findMany({
        where,
        orderBy,
        include: { seller: { select: { name: true, slug: true } } },
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);
    return { total, page, limit, items: items.map((p) => this.shape(p)) };
  }

  /**
   * Lightweight public autocomplete for the storefront search box. Prefix/substring
   * match over product titles, brands and category names; returns a few term
   * suggestions plus matching product cards. Capped small — this is typeahead.
   */
  async suggest(q: string) {
    const term = (q ?? "").trim();
    if (term.length < 1) return { suggestions: [] as string[], products: [] };
    const LIMIT = 8;
    const lower = term.toLowerCase();

    const matches = await this.prisma.product.findMany({
      where: {
        seller: { status: "approved" },
        OR: [
          // Case-insensitive for the same reason as the list filter above.
          { title: { contains: term, mode: "insensitive" } },
          { brand: { contains: term, mode: "insensitive" } },
          { categorySlug: { contains: term, mode: "insensitive" } },
          { subcategory: { contains: term, mode: "insensitive" } },
        ],
      },
      // Prefix matches (more relevant) float up via popularity; substring fills in.
      orderBy: { ratingCount: "desc" },
      take: 24,
      // The imagery columns are selected only to feed leadImage() — search
      // results that carried the emoji alone rendered a glyph per hit.
      select: {
        id: true,
        slug: true,
        title: true,
        emoji: true,
        price: true,
        brand: true,
        images: true,
        categorySlug: true,
        subcategory: true,
        variants: true,
      },
    });

    const products = matches.slice(0, LIMIT).map((p) => ({
      id: p.id,
      slug: p.slug,
      title: p.title,
      brand: p.brand,
      emoji: p.emoji,
      image: leadImage(p),
      price: p.price,
    }));

    // De-duped term suggestions: titles/brands that contain the query, prefix-first.
    const seen = new Set<string>();
    const suggestions: string[] = [];
    const consider = (s: string) => {
      const key = s.toLowerCase();
      if (!key.includes(lower) || seen.has(key)) return;
      seen.add(key);
      suggestions.push(s);
    };
    for (const p of matches) consider(p.title);
    for (const p of matches) consider(p.brand);

    const prefix = (s: string) => (s.toLowerCase().startsWith(lower) ? 0 : 1);
    suggestions.sort((a, b) => prefix(a) - prefix(b));

    return { suggestions: suggestions.slice(0, LIMIT), products };
  }

  async product(idOrSlug: string) {
    const product = await this.prisma.product.findFirst({
      where: { OR: [{ id: idOrSlug }, { slug: idOrSlug }] },
      include: {
        seller: { select: { name: true, slug: true, status: true } },
        priceHistory: { orderBy: { date: "asc" } },
        // Only moderation-approved reviews are public.
        reviews: {
          where: { status: "approved" },
          include: { user: { select: { name: true } } },
          orderBy: { createdAt: "desc" },
        },
      },
    });
    if (!product) throw new NotFoundException("Product not found");
    // Hide products from unapproved/pending sellers on the public storefront.
    if (product.seller?.status !== "approved") throw new NotFoundException("Product not found");
    return {
      ...this.shape(product),
      priceHistory: product.priceHistory.map((p) => ({ date: p.date, price: p.price })),
      reviews: product.reviews.map((r) => ({
        id: r.id,
        author: r.user.name,
        rating: r.rating,
        title: r.title,
        body: r.body,
        date: r.createdAt,
      })),
    };
  }

  async priceHistory(id: string) {
    const product = await this.prisma.product.findUnique({ where: { id }, select: { id: true } });
    if (!product) throw new NotFoundException("Product not found");
    const points = await this.prisma.pricePoint.findMany({
      where: { productId: id },
      orderBy: { date: "asc" },
    });
    return points.map((p) => ({ date: p.date, price: p.price }));
  }

  // ── Write access (admin + owning seller) ──

  async createProduct(dto: CreateProductDto, actor: Actor, ip?: string | null) {
    const sellerId = await this.resolveSellerId(actor, dto.sellerId);
    // Publishing is gated: a seller must hold an active Business Seller plan.
    // Admins are exempt (they manage the catalog directly).
    if (actor.role === "seller") await this.subscriptions.requireBusinessSeller(sellerId);
    const category = await this.prisma.category.findUnique({ where: { slug: dto.categorySlug } });
    if (!category) throw new NotFoundException(`Unknown category "${dto.categorySlug}"`);

    const highlights = dto.highlights ?? [];
    const variants = dto.variants ?? [];
    const slug = await this.uniqueSlug(dto.slug || dto.title);
    const embedding = await this.embeddings.embed(
      this.productText({ ...dto, highlights }),
      "passage",
    );

    const created = await this.prisma.product.create({
      data: {
        slug,
        title: dto.title,
        brand: dto.brand,
        description: dto.description ?? null,
        categorySlug: dto.categorySlug,
        subcategory: dto.subcategory,
        emoji: dto.emoji ?? category.emoji ?? "📦",
        price: dto.price,
        mrp: dto.mrp,
        stock: dto.stock ?? 0,
        inStock: (dto.stock ?? 0) > 0,
        highlights: JSON.stringify(highlights),
        variants: JSON.stringify(variants),
        // A seller who uploads no photos still gets a coherent gallery from the
        // category pools, so a brand-new listing never appears as a blank tile.
        images: JSON.stringify(
          dto.images?.length
            ? dto.images
            : synthesizeGallery(dto.categorySlug, dto.subcategory, slug),
        ),
        embedding: JSON.stringify(embedding),
        sellerId,
      },
    });
    // Seed the price-history series so analytics has a starting point.
    await this.prisma.pricePoint.create({
      data: { productId: created.id, price: created.price, date: new Date() },
    });
    await this.audit.record({
      actor: { id: actor.sub, email: actor.email, role: actor.role },
      action: "product.create",
      entity: "Product",
      entityId: created.id,
      summary: `Created product "${created.title}"`,
      meta: { price: created.price, sellerId },
      ip,
    });
    return this.product(created.id);
  }

  async updateProduct(id: string, dto: UpdateProductDto, actor: Actor, ip?: string | null) {
    const existing = await this.prisma.product.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException("Product not found");
    await this.assertCanMutateProduct(existing.sellerId, actor);

    const data: Prisma.ProductUpdateInput = {};
    if (dto.title !== undefined) data.title = dto.title;
    if (dto.brand !== undefined) data.brand = dto.brand;
    if (dto.description !== undefined) data.description = dto.description;
    if (dto.subcategory !== undefined) data.subcategory = dto.subcategory;
    if (dto.emoji !== undefined) data.emoji = dto.emoji;
    if (dto.mrp !== undefined) data.mrp = dto.mrp;
    if (dto.stock !== undefined) {
      data.stock = dto.stock;
      data.inStock = dto.stock > 0;
    }
    if (dto.highlights !== undefined) data.highlights = JSON.stringify(dto.highlights);
    if (dto.variants !== undefined) data.variants = JSON.stringify(dto.variants);
    // An explicit empty array clears the gallery back to the synthesized set,
    // rather than leaving the product with no picture at all.
    if (dto.images !== undefined) {
      data.images = JSON.stringify(
        dto.images.length
          ? dto.images
          : synthesizeGallery(
              dto.categorySlug ?? existing.categorySlug,
              dto.subcategory ?? existing.subcategory,
              existing.id,
            ),
      );
    }
    if (dto.categorySlug !== undefined) {
      const category = await this.prisma.category.findUnique({ where: { slug: dto.categorySlug } });
      if (!category) throw new NotFoundException(`Unknown category "${dto.categorySlug}"`);
      data.category = { connect: { slug: dto.categorySlug } };
    }

    const priceChanged = dto.price !== undefined && dto.price !== existing.price;
    if (dto.price !== undefined) data.price = dto.price;

    // Recompute the embedding when any searchable text changed.
    const textChanged =
      dto.title !== undefined ||
      dto.brand !== undefined ||
      dto.description !== undefined ||
      dto.subcategory !== undefined ||
      dto.categorySlug !== undefined ||
      dto.highlights !== undefined;
    if (textChanged) {
      data.embedding = JSON.stringify(
        await this.embeddings.embed(
          this.productText({
            title: dto.title ?? existing.title,
            brand: dto.brand ?? existing.brand,
            description: dto.description ?? existing.description ?? undefined,
            categorySlug: dto.categorySlug ?? existing.categorySlug,
            subcategory: dto.subcategory ?? existing.subcategory,
            highlights: dto.highlights ?? safeJson<string[]>(existing.highlights, []),
          }),
          "passage",
        ),
      );
    }

    const updated = await this.prisma.product.update({ where: { id }, data });
    if (priceChanged) {
      await this.prisma.pricePoint.create({
        data: { productId: id, price: updated.price, date: new Date() },
      });
    }
    await this.audit.record({
      actor: { id: actor.sub, email: actor.email, role: actor.role },
      action: "product.update",
      entity: "Product",
      entityId: id,
      summary: `Updated product "${updated.title}"`,
      meta: { priceChanged, from: existing.price, to: updated.price },
      ip,
    });
    return this.product(id);
  }

  async deleteProduct(id: string, actor: Actor, ip?: string | null) {
    const existing = await this.prisma.product.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException("Product not found");
    await this.assertCanMutateProduct(existing.sellerId, actor);
    await this.prisma.product.delete({ where: { id } });
    await this.audit.record({
      actor: { id: actor.sub, email: actor.email, role: actor.role },
      action: "product.delete",
      entity: "Product",
      entityId: id,
      summary: `Deleted product "${existing.title}"`,
      ip,
    });
    return { ok: true, id };
  }

  // ── Categories (admin only; enforced at controller) ──

  async createCategory(dto: CreateCategoryDto, actor: Actor, ip?: string | null) {
    const exists = await this.prisma.category.findUnique({ where: { slug: dto.slug } });
    if (exists) throw new ConflictException(`Category "${dto.slug}" already exists`);
    const created = await this.prisma.category.create({
      data: {
        slug: dto.slug,
        name: dto.name,
        emoji: dto.emoji ?? "🏷️",
        imageUrl: dto.imageUrl ?? null,
        ...(dto.commissionPct !== undefined ? { commissionPct: dto.commissionPct } : {}),
        ...(dto.commissionEnabled !== undefined ? { commissionEnabled: dto.commissionEnabled } : {}),
      },
    });
    await this.audit.record({
      actor: { id: actor.sub, email: actor.email, role: actor.role },
      action: "category.create",
      entity: "Category",
      entityId: created.id,
      summary: `Created category "${created.name}"`,
      ip,
    });
    return created;
  }

  async updateCategory(slug: string, dto: UpdateCategoryDto, actor: Actor, ip?: string | null) {
    const existing = await this.prisma.category.findUnique({ where: { slug } });
    if (!existing) throw new NotFoundException("Category not found");
    const updated = await this.prisma.category.update({
      where: { slug },
      data: {
        name: dto.name ?? existing.name,
        emoji: dto.emoji ?? existing.emoji,
        imageUrl: dto.imageUrl !== undefined ? dto.imageUrl : existing.imageUrl,
        commissionPct: dto.commissionPct ?? existing.commissionPct,
        commissionEnabled:
          dto.commissionEnabled !== undefined ? dto.commissionEnabled : existing.commissionEnabled,
      },
    });
    await this.audit.record({
      actor: { id: actor.sub, email: actor.email, role: actor.role },
      action: "category.update",
      entity: "Category",
      entityId: updated.id,
      summary: `Updated category "${updated.name}"`,
      ip,
    });
    return updated;
  }

  async deleteCategory(slug: string, actor: Actor, ip?: string | null) {
    const existing = await this.prisma.category.findUnique({
      where: { slug },
      include: { _count: { select: { products: true } } },
    });
    if (!existing) throw new NotFoundException("Category not found");
    if (existing._count.products > 0) {
      throw new ConflictException(
        `Category "${slug}" still has ${existing._count.products} product(s)`,
      );
    }
    await this.prisma.category.delete({ where: { slug } });
    await this.audit.record({
      actor: { id: actor.sub, email: actor.email, role: actor.role },
      action: "category.delete",
      entity: "Category",
      entityId: existing.id,
      summary: `Deleted category "${existing.name}"`,
      ip,
    });
    return { ok: true, slug };
  }

  // ── Reviews (create + flag; moderation lives in CmsService) ──

  async createReview(productId: string, userId: string, dto: CreateReviewDto) {
    const product = await this.prisma.product.findUnique({ where: { id: productId } });
    if (!product) throw new NotFoundException("Product not found");
    const review = await this.prisma.review.create({
      data: {
        productId,
        userId,
        rating: dto.rating,
        title: dto.title,
        body: dto.body,
        status: "pending", // enters the moderation queue
      },
    });
    return { id: review.id, status: review.status, message: "Review submitted for moderation." };
  }

  async flagReview(reviewId: string, reason?: string) {
    const review = await this.prisma.review.findUnique({ where: { id: reviewId } });
    if (!review) throw new NotFoundException("Review not found");
    await this.prisma.review.update({
      where: { id: reviewId },
      data: { flagged: true, reports: { increment: 1 }, flagReason: reason ?? review.flagReason },
    });
    return { ok: true };
  }

  // ── Embedding maintenance (admin) ──

  /** (Re)compute embeddings for every product. Run after switching embedding providers. */
  async reindexEmbeddings(actor?: Actor, ip?: string | null) {
    const all = await this.prisma.product.findMany();
    let count = 0;
    for (const p of all) {
      const embedding = await this.embeddings.embed(
        this.productText({
          title: p.title,
          brand: p.brand,
          description: p.description ?? undefined,
          categorySlug: p.categorySlug,
          subcategory: p.subcategory,
          highlights: safeJson<string[]>(p.highlights, []),
        }),
        "passage",
      );
      await this.prisma.product.update({
        where: { id: p.id },
        data: { embedding: JSON.stringify(embedding) },
      });
      count++;
    }
    if (actor) {
      await this.audit.record({
        actor: { id: actor.sub, email: actor.email, role: actor.role },
        action: "catalog.reindex",
        entity: "Product",
        summary: `Reindexed ${count} product embeddings (${this.embeddings.provider})`,
        ip,
      });
    }
    return { reindexed: count, provider: this.embeddings.provider };
  }

  // ── helpers ──

  private productText(p: {
    title: string;
    brand: string;
    description?: string;
    categorySlug: string;
    subcategory: string;
    highlights?: string[];
  }): string {
    return [
      p.title,
      p.brand,
      p.subcategory,
      p.categorySlug,
      p.description ?? "",
      (p.highlights ?? []).join(" "),
    ]
      .filter(Boolean)
      .join(" ");
  }

  private async resolveSellerId(actor: Actor, requested?: string): Promise<string> {
    if (actor.role === "seller") {
      const seller = await this.prisma.seller.findUnique({ where: { userId: actor.sub } });
      if (!seller) throw new ForbiddenException("No seller profile linked to this account");
      return seller.id;
    }
    // admin
    if (requested) {
      const seller = await this.prisma.seller.findUnique({ where: { id: requested } });
      if (!seller) throw new NotFoundException("sellerId not found");
      return requested;
    }
    const any = await this.prisma.seller.findFirst();
    if (!any) throw new NotFoundException("No sellers exist to attribute the product to");
    return any.id;
  }

  private async assertCanMutateProduct(productSellerId: string, actor: Actor) {
    if (actor.role === "admin") return;
    if (actor.role === "seller") {
      const seller = await this.prisma.seller.findUnique({ where: { userId: actor.sub } });
      if (seller && seller.id === productSellerId) return;
    }
    throw new ForbiddenException("You can only modify your own products");
  }

  private slugify(s: string): string {
    return s
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60);
  }

  private async uniqueSlug(seed: string): Promise<string> {
    const base = this.slugify(seed) || "product";
    let slug = base;
    for (let i = 0; i < 5; i++) {
      const taken = await this.prisma.product.findUnique({ where: { slug } });
      if (!taken) return slug;
      slug = `${base}-${Math.floor(Math.random() * 1e6).toString(36)}`;
    }
    return `${base}-${Date.now().toString(36)}`;
  }

  // biome-ignore lint/suspicious/noExplicitAny: prisma row with includes
  private shape(p: any) {
    const discountPct = p.mrp > 0 ? Math.round(((p.mrp - p.price) / p.mrp) * 100) : 0;
    return {
      id: p.id,
      slug: p.slug,
      title: p.title,
      brand: p.brand,
      categorySlug: p.categorySlug,
      subcategory: p.subcategory,
      emoji: p.emoji,
      price: p.price,
      mrp: p.mrp,
      discountPct,
      rating: p.rating,
      ratingCount: p.ratingCount,
      stock: p.stock,
      inStock: p.inStock,
      highlights: safeJson<string[]>(p.highlights, []),
      variants: safeJson<unknown[]>(p.variants, []),
      // Resolved rather than read straight off the column, so a product created
      // between a deploy and the backfill still ships a gallery instead of an
      // empty array that the storefront would render as a bare emoji tile.
      images: resolveImages(p),
      sellerId: p.sellerId,
      sellerName: p.seller?.name ?? null,
      registeredAt: p.registeredAt,
    };
  }
}
