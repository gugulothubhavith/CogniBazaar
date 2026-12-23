import { BadRequestException, ForbiddenException, Injectable, Logger, NotFoundException } from "@nestjs/common";
import type { AuthUser } from "../common/decorators/current-user.decorator";
import { DocumentsService } from "../documents/documents.service";
import { leadImage } from "../catalog/product-images";
import { PrismaService } from "../prisma/prisma.service";
import { RealtimeGateway } from "../realtime/realtime.gateway";
import { SubscriptionsService } from "../subscriptions/subscriptions.service";
import type {
  AdminUpdateSellerDto,
  AiDescribeDto,
  AiPriceDto,
  AiSeoDto,
  UpdateMySellerDto,
} from "./dto";

const SELLER_FULL_SELECT = {
  id: true,
  userId: true,
  name: true,
  slug: true,
  categorySlug: true,
  rating: true,
  gstin: true,
  status: true,
  tier: true,
  commissionPct: true,
  rejectReason: true,
  suspendReason: true,
  suspendedUntil: true,
  chatEnabled: true,
  email: true,
  phone: true,
  description: true,
  logo: true,
  banner: true,
  region: true,
  addressLine: true,
  city: true,
  state: true,
  pincode: true,
  pan: true,
  website: true,
  bankName: true,
  bankAccount: true,
  ifsc: true,
  createdAt: true,
} as const;

@Injectable()
export class SellersService {
  private readonly log = new Logger("SellersService");

  constructor(
    private readonly prisma: PrismaService,
    private readonly subscriptions: SubscriptionsService,
    private readonly documents: DocumentsService,
    private readonly realtime: RealtimeGateway,
  ) {}

  // ── Admin ──
  listForAdmin(status?: string) {
    return this.prisma.seller.findMany({
      where: status ? { status } : undefined,
      // Pending surface first, then newest.
      orderBy: [{ status: "asc" }, { createdAt: "desc" }],
      include: { _count: { select: { products: true, orders: true } } },
    });
  }

  async pendingCount() {
    const pending = await this.prisma.seller.count({ where: { status: "pending" } });
    return { pending };
  }

  async getForAdmin(id: string) {
    const seller = await this.prisma.seller.findUnique({
      where: { id },
      include: { _count: { select: { products: true, orders: true } } },
    });
    if (!seller) throw new NotFoundException("Seller not found");
    return seller;
  }

  async adminUpdate(id: string, dto: AdminUpdateSellerDto) {
    await this.ensureSeller(id);
    // Status changes must go through the audited setStatus flow (which clears
    // reject/suspend fields and records an audit entry) — not this generic update.
    const { status, ...rest } = dto;
    void status;
    return this.prisma.seller.update({
      where: { id },
      data: { ...rest },
      include: { _count: { select: { products: true, orders: true } } },
    });
  }

  // approve / reject / suspend — records reason + suspension window, all shown to the seller.
  async setStatus(id: string, status: string, opts: { reason?: string; suspendDays?: number } = {}) {
    await this.ensureSeller(id);
    const reason = opts.reason ?? undefined;
    const data: {
      status: string;
      rejectReason?: string | null;
      suspendReason?: string | null;
      suspendedUntil?: Date | null;
    } = { status };

    if (status === "rejected") {
      data.rejectReason = reason ?? null;
      data.suspendReason = null;
      data.suspendedUntil = null;
    } else if (status === "suspended") {
      data.suspendReason = reason ?? null;
      // suspendDays > 0 → temporary until that date; 0/omitted → permanent ("full time").
      data.suspendedUntil =
        opts.suspendDays && opts.suspendDays > 0
          ? new Date(Date.now() + opts.suspendDays * 24 * 60 * 60 * 1000)
          : null;
    } else if (status === "approved") {
      // Clear all penalty state on (re)approval.
      data.rejectReason = null;
      data.suspendReason = null;
      data.suspendedUntil = null;
    }
    return this.prisma.seller.update({ where: { id }, data });
  }

  // ── Admin↔seller messaging ──
  private readonly CHAT_FLAG = "seller_chat_global";

  async getGlobalChat() {
    const flag = await this.prisma.featureFlag.findUnique({ where: { key: this.CHAT_FLAG } });
    return { enabled: flag?.enabled ?? false };
  }

  async setGlobalChat(enabled: boolean) {
    await this.prisma.featureFlag.upsert({
      where: { key: this.CHAT_FLAG },
      update: { enabled },
      create: {
        key: this.CHAT_FLAG,
        enabled,
        description: "When on, every seller may reply to admin messages.",
      },
    });
    return { enabled };
  }

  async setSellerChat(id: string, enabled: boolean) {
    await this.ensureSeller(id);
    return this.prisma.seller.update({
      where: { id },
      data: { chatEnabled: enabled },
      include: { _count: { select: { products: true, orders: true } } },
    });
  }

  async adminMessages(id: string) {
    await this.ensureSeller(id);
    await this.prisma.sellerMessage.updateMany({
      where: { sellerId: id, sender: "seller", readByAdmin: false },
      data: { readByAdmin: true },
    });
    return this.prisma.sellerMessage.findMany({
      where: { sellerId: id },
      orderBy: { createdAt: "asc" },
    });
  }

  async adminSend(id: string, body: string, kind?: string) {
    await this.ensureSeller(id);
    return this.prisma.sellerMessage.create({
      data: {
        sellerId: id,
        sender: "admin",
        kind: kind === "notice" ? "notice" : "message",
        body,
        readByAdmin: true,
      },
    });
  }

  /** Effective reply permission = global flag OR the seller's own toggle. */
  private async canReply(seller: { chatEnabled: boolean }) {
    const { enabled } = await this.getGlobalChat();
    return enabled || seller.chatEnabled;
  }

  async myMessages(userId: string) {
    const seller = await this.resolveMine(userId);
    await this.prisma.sellerMessage.updateMany({
      where: { sellerId: seller.id, sender: "admin", readBySeller: false },
      data: { readBySeller: true },
    });
    const messages = await this.prisma.sellerMessage.findMany({
      where: { sellerId: seller.id },
      orderBy: { createdAt: "asc" },
    });
    return { canReply: await this.canReply(seller), messages };
  }

  async mySend(userId: string, body: string) {
    const seller = await this.resolveMine(userId);
    if (!(await this.canReply(seller))) {
      throw new ForbiddenException("Replies are disabled until an admin enables chat for you.");
    }
    return this.prisma.sellerMessage.create({
      data: { sellerId: seller.id, sender: "seller", kind: "message", body },
    });
  }

  async adminDashboard(id: string) {
    await this.ensureSeller(id);
    return this.dashboard(id);
  }

  async adminProducts(id: string) {
    await this.ensureSeller(id);
    return this.listProducts(id);
  }

  // ── Seller self-service ──

  /** Resolve the calling seller, or 404 if no profile exists. */
  private async resolveMine(userId: string) {
    const seller = await this.prisma.seller.findUnique({ where: { userId } });
    if (!seller) throw new NotFoundException("No seller profile linked to this account");
    return seller;
  }

  async me(userId: string) {
    const seller = await this.prisma.seller.findUnique({
      where: { userId },
      select: { ...SELLER_FULL_SELECT, id: true },
    });
    // No profile → signal the web to offer "register as seller".
    if (!seller) return { status: "none" as const };
    // Attach subscription access so the storefront can gate selling + AI tools.
    const access = await this.subscriptions.access(seller.id);
    return { ...seller, access };
  }

  async updateMe(userId: string, dto: UpdateMySellerDto) {
    const seller = await this.resolveMine(userId);
    return this.prisma.seller.update({
      where: { id: seller.id },
      data: { ...dto },
      select: SELLER_FULL_SELECT,
    });
  }

  async myDashboard(userId: string) {
    const seller = await this.resolveMine(userId);
    return this.dashboard(seller.id);
  }

  async myOrders(userId: string, status?: string) {
    const seller = await this.resolveMine(userId);
    // The seller queue filters by APPROVAL state (pending/accepted/rejected),
    // which is what the storefront seller portal tabs request.
    const approval = ["pending", "accepted", "rejected"].includes(status ?? "")
      ? { approvalStatus: status }
      : {};
    return this.prisma.order.findMany({
      where: { sellerId: seller.id, ...approval },
      include: { items: true, user: { select: { name: true } } },
      // Pending approval first, then newest.
      orderBy: [{ approvalStatus: "asc" }, { createdAt: "desc" }],
    });
  }

  async acceptOrder(userId: string, orderId: string) {
    const seller = await this.resolveMine(userId);
    const order = await this.prisma.order.findUnique({ where: { id: orderId } });
    if (!order) throw new NotFoundException("Order not found");
    if (order.sellerId !== seller.id) throw new ForbiddenException("Not your order");
    if (order.approvalStatus !== "pending")
      throw new ForbiddenException("This order is no longer awaiting approval.");
    const updated = await this.prisma.order.update({
      where: { id: orderId },
      data: { approvalStatus: "accepted", status: "packed" },
      include: { items: true, user: { select: { name: true } } },
    });
    // Per spec: shipping label / AWB is generated immediately after the seller
    // confirms the order. Best-effort — never block the acceptance.
    try {
      await this.documents.ensureShipment(orderId);
      await this.documents.issue("awb_label", { orderId });
      await this.documents.issue("shipping_label", { orderId });
      await this.documents.issue("package_invoice", { orderId });
    } catch (err) {
      this.log.warn(`shipment/label generation failed for ${orderId}: ${String(err)}`);
    }
    return updated;
  }

  async rejectOrder(userId: string, orderId: string, reason: string) {
    const seller = await this.resolveMine(userId);
    const order = await this.prisma.order.findUnique({ where: { id: orderId } });
    if (!order) throw new NotFoundException("Order not found");
    if (order.sellerId !== seller.id) throw new ForbiddenException("Not your order");
    if (order.approvalStatus !== "pending")
      throw new ForbiddenException("This order is no longer awaiting approval.");
    return this.prisma.order.update({
      where: { id: orderId },
      data: { approvalStatus: "rejected", status: "cancelled", rejectReason: reason },
      include: { items: true, user: { select: { name: true } } },
    });
  }

  /** Resolve one of the seller's own orders or 404/403. */
  private async resolveMyOrder(userId: string, orderId: string) {
    const seller = await this.resolveMine(userId);
    const order = await this.prisma.order.findUnique({ where: { id: orderId } });
    if (!order) throw new NotFoundException("Order not found");
    if (order.sellerId !== seller.id) throw new ForbiddenException("Not your order");
    return { seller, order };
  }

  /**
   * Seller fulfilment: advance an accepted order forward-only along
   * packed → shipped → out_for_delivery. "delivered" stays admin-only.
   */
  async setMyOrderStatus(userId: string, orderId: string, status: string) {
    const { order } = await this.resolveMyOrder(userId, orderId);
    if (order.approvalStatus !== "accepted") {
      throw new ForbiddenException("Accept the order before updating fulfilment.");
    }
    const SELLER_TRANSITIONS: Record<string, string[]> = {
      packed: ["shipped"],
      shipped: ["out_for_delivery"],
    };
    if (!(SELLER_TRANSITIONS[order.status] ?? []).includes(status)) {
      throw new BadRequestException(`Cannot change order status from "${order.status}" to "${status}".`);
    }
    const updated = await this.prisma.order.update({
      where: { id: orderId },
      data: { status },
      include: { items: true, user: { select: { name: true } } },
    });
    this.realtime.toUser(order.userId, "order:updated", { orderId, status });
    return updated;
  }

  /** Documents (AWB / shipping label / packing invoice) for one of the seller's orders. */
  async myOrderDocuments(userId: string, orderId: string) {
    const { seller } = await this.resolveMyOrder(userId, orderId);
    return this.prisma.documentRecord.findMany({
      where: { orderId, sellerId: seller.id },
      orderBy: { issuedAt: "desc" },
    });
  }

  /** All of the seller's documents (newest first, capped). */
  async myDocuments(userId: string) {
    const seller = await this.resolveMine(userId);
    return this.prisma.documentRecord.findMany({
      where: { sellerId: seller.id },
      orderBy: { issuedAt: "desc" },
      take: 200,
    });
  }

  /**
   * Heal an accepted order whose best-effort label generation failed:
   * re-ensure the shipment and idempotently issue the printable set.
   */
  async regenerateMyOrderDocuments(userId: string, orderId: string) {
    const { seller, order } = await this.resolveMyOrder(userId, orderId);
    if (order.approvalStatus !== "accepted") {
      throw new ForbiddenException("Documents are generated after you accept the order.");
    }
    await this.documents.ensureShipment(orderId);
    await this.documents.issue("awb_label", { orderId });
    await this.documents.issue("shipping_label", { orderId });
    await this.documents.issue("package_invoice", { orderId });
    return this.prisma.documentRecord.findMany({
      where: { orderId, sellerId: seller.id },
      orderBy: { issuedAt: "desc" },
    });
  }

  async myComplaints(userId: string) {
    const seller = await this.resolveMine(userId);
    const complaints = await this.prisma.complaint.findMany({
      where: { target: "seller", sellerId: seller.id },
      orderBy: { createdAt: "desc" },
    });
    // Complaint has no `user` relation in the schema; resolve buyer names by id.
    const buyers = await this.buyerNames(complaints.map((c) => c.userId));
    return complaints.map((c) => ({ ...c, buyerName: buyers.get(c.userId) ?? null }));
  }

  async replyComplaint(userId: string, complaintId: string, message: string) {
    const seller = await this.resolveMine(userId);
    const complaint = await this.prisma.complaint.findUnique({ where: { id: complaintId } });
    if (!complaint) throw new NotFoundException("Complaint not found");
    if (complaint.sellerId !== seller.id) throw new ForbiddenException("Not your complaint");
    return this.prisma.complaint.update({
      where: { id: complaintId },
      data: {
        sellerResponse: message,
        status: complaint.status === "open" ? "in_progress" : complaint.status,
      },
    });
  }

  /** Map of userId → name for the given ids (de-duped). */
  private async buyerNames(ids: string[]): Promise<Map<string, string>> {
    const unique = Array.from(new Set(ids));
    if (unique.length === 0) return new Map();
    const users = await this.prisma.user.findMany({
      where: { id: { in: unique } },
      select: { id: true, name: true },
    });
    return new Map(users.map((u) => [u.id, u.name]));
  }

  // ── Products (admin/self share this internal helper) ──
  private async listProducts(sellerId: string) {
    const rows = await this.prisma.product.findMany({
      where: { sellerId },
      orderBy: { createdAt: "desc" },
      // emoji + the imagery columns so listProducts can hand back a resolved
      // photo; the seller's product table showed an empty tile without them.
      select: {
        id: true,
        title: true,
        price: true,
        mrp: true,
        stock: true,
        inStock: true,
        createdAt: true,
        emoji: true,
        images: true,
        categorySlug: true,
        subcategory: true,
        variants: true,
      },
    });
    return rows.map((p) => ({
      id: p.id,
      title: p.title,
      price: p.price,
      mrp: p.mrp,
      stock: p.stock,
      inStock: p.inStock,
      createdAt: p.createdAt,
      emoji: p.emoji,
      categorySlug: p.categorySlug,
      image: leadImage(p),
    }));
  }

  // ── Dashboard analytics (deterministic, no Math.random) ──
  private async dashboard(sellerId: string) {
    const seller = await this.prisma.seller.findUnique({
      where: { id: sellerId },
      include: { products: true, orders: true },
    });
    if (!seller) throw new NotFoundException("Seller not found");

    const products = seller.products;
    const orders = seller.orders;

    const totalProducts = products.length;
    const activeProducts = products.filter((p) => p.inStock).length;
    const lowStock = products.filter((p) => p.stock < 10).length;
    const inventoryValue = products.reduce((s, p) => s + p.price * p.stock, 0);
    const avgPrice = totalProducts
      ? Math.round(products.reduce((s, p) => s + p.price, 0) / totalProducts)
      : 0;

    // Revenue = sum of accepted-order totals attributed to this seller.
    const revenue = orders
      .filter((o) => o.approvalStatus === "accepted")
      .reduce((s, o) => s + o.total, 0);
    const totalOrders = orders.length;
    const pendingOrders = orders.filter((o) => o.approvalStatus === "pending").length;

    // Top products by ratingCount, then price.
    const topProducts = [...products]
      .sort((a, b) => b.ratingCount - a.ratingCount || b.price - a.price)
      .slice(0, 5)
      .map((p) => ({
        id: p.id,
        title: p.title,
        price: p.price,
        ratingCount: p.ratingCount,
        // `products` here are full records, so the photo resolves directly.
        // Without it the seller hub rendered a bare glyph per product row.
        emoji: p.emoji,
        image: leadImage(p),
      }));

    return {
      seller: { id: seller.id, name: seller.name, tier: seller.tier, status: seller.status },
      revenue,
      totalProducts,
      activeProducts,
      lowStock,
      avgPrice,
      inventoryValue,
      pendingOrders,
      totalOrders,
      topProducts,
      insights: this.insights({
        seller,
        totalProducts,
        activeProducts,
        lowStock,
        avgPrice,
        revenue,
        pendingOrders,
      }),
    };
  }

  /** Three deterministic, AI-style business insights derived from the numbers. */
  private insights(d: {
    seller: { tier: string; commissionPct: number; rating: number };
    totalProducts: number;
    activeProducts: number;
    lowStock: number;
    avgPrice: number;
    revenue: number;
    pendingOrders: number;
  }): string[] {
    const out: string[] = [];

    if (d.lowStock > 0) {
      out.push(
        `${d.lowStock} product(s) are low on stock (<10 units). Restock soon to avoid lost sales.`,
      );
    } else {
      out.push("Inventory levels are healthy — no products are running low on stock.");
    }

    if (d.pendingOrders > 0) {
      out.push(
        `${d.pendingOrders} order(s) await your approval. Accepting promptly improves buyer trust and delivery SLAs.`,
      );
    } else {
      const inactive = d.totalProducts - d.activeProducts;
      out.push(
        inactive > 0
          ? `${inactive} product(s) are out of stock. Replenishing them could lift catalog reach.`
          : "Your entire catalog is in stock — strong storefront coverage.",
      );
    }

    out.push(
      `Est. revenue of ₹${d.revenue.toLocaleString("en-IN")} at avg price ₹${d.avgPrice.toLocaleString("en-IN")}. ` +
        `As a ${d.seller.tier}-tier seller (${d.seller.commissionPct}% commission, ${d.seller.rating}★), ` +
        `bundling top sellers can grow basket size.`,
    );

    return out;
  }

  // ── AI tools (template-based, deterministic) ──
  // Gated behind the AI Cogni plan for sellers; admins are exempt.

  private async assertAiAccess(user: AuthUser) {
    if (user.role !== "seller") return;
    const seller = await this.resolveMine(user.sub);
    await this.subscriptions.requireAiCogni(seller.id);
  }

  async aiDescribe(dto: AiDescribeDto, user: AuthUser): Promise<{ description: string }> {
    await this.assertAiAccess(user);
    const brand = dto.brand?.trim();
    const category = dto.category?.trim() || "product";
    const lead = brand ? `${brand} ${dto.title}` : dto.title;
    const description =
      `Meet the ${lead} — a standout ${category} crafted for everyday excellence. ` +
      `Thoughtfully designed with premium materials and reliable performance, ` +
      `it blends style and substance to fit seamlessly into your life. ` +
      `${brand ? `Backed by ${brand}'s trusted quality, ` : ""}` +
      `it's the smart pick for shoppers who refuse to compromise. ` +
      `Order today and experience the difference.`;
    return { description };
  }

  async aiSeo(
    dto: AiSeoDto,
    user: AuthUser,
  ): Promise<{ seoTitle: string; keywords: string[]; metaDescription: string }> {
    await this.assertAiAccess(user);
    const title = dto.title.trim();
    const tokens = title
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, " ")
      .split(/\s+/)
      .filter((w) => w.length > 2);
    const keywords = Array.from(
      new Set([...tokens, "buy online", "best price", "free shipping", "offers"]),
    ).slice(0, 10);
    return {
      seoTitle: `Buy ${title} Online — Best Price & Offers | CogniBazaar`,
      keywords,
      metaDescription:
        `Shop ${title} at CogniBazaar. Genuine quality, best prices, fast delivery and easy returns. ` +
        `Compare offers and order ${title} online today.`,
    };
  }

  async aiPrice(
    dto: AiPriceDto,
    user: AuthUser,
  ): Promise<{ recommendedPrice: number; reasoning: string }> {
    await this.assertAiAccess(user);
    const price = Math.max(0, dto.price);
    const mrp = Math.max(price, dto.mrp); // mrp can't be below current price
    const category = dto.category?.trim()?.toLowerCase();

    const factor = this.priceFactor(category); // 0..1
    const recommendedPrice = Math.round(price + (mrp - price) * factor);

    const discountPct = mrp > 0 ? Math.round(((mrp - recommendedPrice) / mrp) * 100) : 0;
    const reasoning =
      `Positioned ${Math.round(factor * 100)}% of the way from your current price (₹${price.toLocaleString("en-IN")}) ` +
      `toward MRP (₹${mrp.toLocaleString("en-IN")})${category ? ` for the ${category} category` : ""}. ` +
      `At ₹${recommendedPrice.toLocaleString("en-IN")} (~${discountPct}% off MRP) you capture extra margin ` +
      `while keeping a visible discount that converts.`;
    return { recommendedPrice, reasoning };
  }

  // ── helpers ──

  private priceFactor(category?: string): number {
    switch (category) {
      case "electronics":
        return 0.35;
      case "fashion":
      case "apparel":
        return 0.6;
      case "luxury":
      case "jewelry":
        return 0.7;
      case "grocery":
        return 0.25;
      default:
        return 0.5;
    }
  }

  private async ensureSeller(id: string) {
    const found = await this.prisma.seller.findUnique({ where: { id }, select: { id: true } });
    if (!found) throw new NotFoundException("Seller not found");
  }
}
