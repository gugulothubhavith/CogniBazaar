import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { AuditService } from "../audit/audit.service";
import type { Actor } from "../catalog/catalog.service";
import { leadImage } from "../catalog/product-images";
import { PrismaService } from "../prisma/prisma.service";
import { RealtimeGateway } from "../realtime/realtime.gateway";
import {
  type Party,
  canSeeMessage,
  canTransition,
  isReopen,
  partyFor,
  slaDueAt,
  slaState,
} from "./complaint-sla";
import { resolveScope, routeComplaint } from "./complaint-scope";
import type { CreateComplaintDto, UpdateComplaintDto } from "./dto";

@Injectable()
export class SupportService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly realtime: RealtimeGateway,
  ) {}

  // ── Invoices ──
  /** Get (or lazily generate) the tax invoice for an order. */
  async invoiceForOrder(orderId: string, actor: Actor) {
    const order = await this.prisma.order.findUnique({ where: { id: orderId }, include: { items: true } });
    if (!order) throw new NotFoundException("Order not found");
    if (order.userId !== actor.sub && actor.role !== "admin")
      throw new ForbiddenException("Not your order");

    const existing = await this.prisma.invoice.findUnique({ where: { orderId } });
    if (existing) return { ...existing, items: order.items };

    const breakdown = this.gst(order.total, 18);
    const seq = (await this.prisma.invoice.count()) + 1;
    const number = `INV-2026-${String(seq).padStart(6, "0")}`;
    const created = await this.prisma.invoice.create({
      data: {
        number,
        orderId,
        userId: order.userId,
        subtotal: breakdown.taxable,
        taxRate: 18,
        cgst: breakdown.cgst,
        sgst: breakdown.sgst,
        total: order.total,
        status: order.status === "cancelled" ? "refunded" : "paid",
      },
    });
    return { ...created, items: order.items };
  }

  listInvoices() {
    return this.prisma.invoice.findMany({ orderBy: { issuedAt: "desc" }, take: 200 });
  }
  listMyInvoices(userId: string) {
    return this.prisma.invoice.findMany({ where: { userId }, orderBy: { issuedAt: "desc" } });
  }

  /** Split a GST-inclusive gross total into taxable value + CGST/SGST. */
  private gst(gross: number, rate: number) {
    const taxable = Math.round(gross / (1 + rate / 100));
    const tax = gross - taxable;
    // Whole-₹ split with exact reconciliation: cgst + sgst === tax.
    const cgst = Math.floor(tax / 2);
    return { taxable, cgst, sgst: tax - cgst };
  }

  // ── Complaints / tickets ──
  async createComplaint(userId: string, dto: CreateComplaintDto) {
    const target = dto.target === "seller" ? "seller" : "admin";

    // For seller-targeted complaints, resolve the seller from the order's first
    // item when no sellerId was supplied.
    let sellerId = target === "seller" ? dto.sellerId : undefined;
    if (target === "seller" && !sellerId && dto.orderId) {
      const order = await this.prisma.order.findUnique({
        where: { id: dto.orderId },
        select: { sellerId: true },
      });
      if (order?.sellerId) sellerId = order.sellerId;
    }

    // Scope and routing decisions live in complaint-scope.ts so they can be
    // tested without a database; only the product lookup needs one.
    const requestedScope = resolveScope({
      requested: dto.scope,
      productId: dto.productId,
      orderId: dto.orderId,
    });

    let productId: string | undefined;
    if (requestedScope === "product") {
      if (!dto.productId) {
        throw new BadRequestException("A product complaint must name a product.");
      }
      // Verified rather than trusted. An unchecked id would let anyone attach a
      // complaint to a product that does not exist, or pin one on a seller they
      // have never dealt with — and it would appear in that seller's queue.
      const product = await this.prisma.product.findUnique({
        where: { id: dto.productId },
        select: { id: true, sellerId: true },
      });
      if (!product) throw new BadRequestException("That product no longer exists.");

      // Only a buyer of this product may complain about it.
      //
      // Enforced here rather than by hiding the button: the endpoint is public
      // to any signed-in account, so without this anyone could file complaints
      // against any product — flooding a competitor's queue, or manufacturing a
      // complaint history to damage a seller's standing. The UI hides the entry
      // point too, but that is a convenience, not the control.
      const purchased = await this.prisma.orderItem.findFirst({
        where: { productId: product.id, order: { userId } },
        select: { id: true },
      });
      if (!purchased) {
        throw new ForbiddenException(
          "You can only report a problem with an item you have ordered.",
        );
      }

      productId = product.id;
      // Route to whoever actually sells it, unless the platform was addressed.
      if (target === "seller" && !sellerId) sellerId = product.sellerId ?? undefined;
    }

    const routed = routeComplaint({
      scope: requestedScope,
      target,
      sellerId,
    });
    const scope = routed.scope;
    const finalTarget = routed.target;
    sellerId = routed.sellerId;

    const priority = dto.priority ?? "medium";
    const created = await this.prisma.complaint.create({
      data: {
        userId,
        orderId: dto.orderId,
        subject: dto.subject,
        message: dto.message,
        category: dto.category ?? "other",
        priority,
        target: finalTarget,
        sellerId: finalTarget === "seller" ? sellerId : undefined,
        scope,
        productId,
        // The clock starts now; how long it runs depends on priority.
        slaDueAt: slaDueAt(priority, new Date()),
      },
    });

    // The opening message becomes the first entry in the thread, so the
    // conversation reads as one sequence rather than a subject line followed by
    // replies that appear to answer nothing.
    const author = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { name: true },
    });
    await this.prisma.complaintMessage.create({
      data: {
        complaintId: created.id,
        authorRole: "customer",
        authorId: userId,
        authorName: author?.name ?? "Customer",
        body: dto.message,
      },
    });

    await this.notifyParties(created.id, "complaint:created", {
      id: created.id,
      subject: created.subject,
      priority: created.priority,
      target: created.target,
    });
    return created;
  }

  /**
   * Product summary attached to every complaint listing.
   *
   * Just enough to render a row — title, image and seller — without shipping the
   * whole product record (description, variants, embedding) into a support UI
   * that never reads it.
   */
  private static readonly PRODUCT_SUMMARY = {
    // categorySlug/subcategory/variants ride along purely so leadImage() can
    // resolve a photo. `images` alone is a JSON string the client cannot use,
    // which is why every complaint row rendered the emoji instead.
    select: {
      id: true,
      title: true,
      emoji: true,
      images: true,
      categorySlug: true,
      subcategory: true,
      variants: true,
      sellerId: true,
    },
  } as const;

  /**
   * Replace the raw `images` JSON on an attached product with a resolved
   * `image` URL, so a complaint row can render the actual product photo.
   */
  private static withProductImage<T extends { product?: ProductSummaryRow | null }>(row: T) {
    if (!row.product) return row;
    const p = row.product;
    return {
      ...row,
      product: {
        id: p.id,
        title: p.title,
        emoji: p.emoji,
        sellerId: p.sellerId,
        image: leadImage(p),
      },
    };
  }

  async listMyComplaints(userId: string) {
    const rows = await this.prisma.complaint.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      include: { product: SupportService.PRODUCT_SUMMARY },
    });
    return rows.map((r) => SupportService.withProductImage(r));
  }

  listComplaints(status?: string, priority?: string, scope?: string, productId?: string) {
    const where: Prisma.ComplaintWhereInput = {};
    if (status) where.status = status;
    if (priority) where.priority = priority;
    // Scope and product filters are what make "every complaint about this
    // product" answerable, which is the question a seller and a category manager
    // both actually ask.
    if (scope) where.scope = scope;
    if (productId) where.productId = productId;
    return this.prisma.complaint
      .findMany({
        where,
        orderBy: [{ status: "asc" }, { createdAt: "desc" }],
        take: 300,
        include: { product: SupportService.PRODUCT_SUMMARY },
      })
      .then((rows) => rows.map((r) => SupportService.withProductImage(r)));
  }

  async complaintStats() {
    const [open, inProgress, resolved, urgent] = await Promise.all([
      this.prisma.complaint.count({ where: { status: "open" } }),
      this.prisma.complaint.count({ where: { status: "in_progress" } }),
      this.prisma.complaint.count({ where: { status: "resolved" } }),
      this.prisma.complaint.count({ where: { priority: "urgent", status: { not: "closed" } } }),
    ]);
    return { open, inProgress, resolved, urgent };
  }

  async updateComplaint(id: string, dto: UpdateComplaintDto, actor?: Actor) {
    const updated = await this.prisma.complaint.update({ where: { id }, data: dto });
    await this.audit.record({
      actor: actor ? { id: actor.sub, email: actor.email, role: actor.role } : null,
      action: "complaint.update",
      entity: "Complaint",
      entityId: id,
      summary: `Complaint → ${dto.status ?? updated.status}`,
    });
    return updated;
  }

  // ── The triangle: customer ⇄ seller ⇄ platform ─────────────────────────────

  /**
   * Resolve who the viewer is on this complaint, refusing anyone unrelated.
   *
   * Every threaded operation goes through here, so a customer cannot read
   * someone else's complaint by guessing an id — the ownership check lives in
   * one place rather than being re-derived per endpoint.
   */
  private async authorise(
    complaintId: string,
    actor: Actor,
  ): Promise<{ complaint: ComplaintRow; party: Party }> {
    const complaint = await this.prisma.complaint.findUnique({ where: { id: complaintId } });
    if (!complaint) throw new NotFoundException("Complaint not found");

    const seller =
      actor.role === "seller"
        ? await this.prisma.seller.findUnique({ where: { userId: actor.sub }, select: { id: true } })
        : null;

    const party = partyFor(
      { userId: actor.sub, role: actor.role, sellerId: seller?.id },
      { userId: complaint.userId, sellerId: complaint.sellerId },
    );
    if (!party) throw new ForbiddenException("This complaint is not yours.");
    return { complaint, party };
  }

  /** The full conversation, filtered to what this viewer is allowed to see. */
  async thread(complaintId: string, actor: Actor) {
    const { complaint, party } = await this.authorise(complaintId, actor);
    const messages = await this.prisma.complaintMessage.findMany({
      where: { complaintId },
      orderBy: { createdAt: "asc" },
    });

    return {
      complaint: { ...complaint, sla: slaState(complaint) },
      viewerParty: party,
      // Internal staff notes never leave the admin side.
      messages: messages.filter((m) => canSeeMessage(party, m)),
    };
  }

  /** Post a reply. The first reply from someone other than the raiser stops the SLA clock. */
  async addMessage(
    complaintId: string,
    body: string,
    actor: Actor,
    opts: { internal?: boolean } = {},
  ) {
    const { complaint, party } = await this.authorise(complaintId, actor);
    if (!body.trim()) throw new BadRequestException("A reply needs some text.");

    // Only staff can write internal notes. A seller or customer asking for one
    // gets an ordinary visible message rather than a hidden one, so nobody can
    // believe they wrote something private that everyone can read.
    const isInternal = Boolean(opts.internal) && party === "admin";

    const author = await this.prisma.user.findUnique({
      where: { id: actor.sub },
      select: { name: true },
    });

    const message = await this.prisma.complaintMessage.create({
      data: {
        complaintId,
        authorRole: party,
        authorId: actor.sub,
        authorName: author?.name ?? party,
        body: body.trim(),
        isInternal,
      },
    });

    // "First response" means the first time somebody answered the person who
    // raised it. A customer replying to their own complaint does not count, and
    // neither does an internal note nobody outside can see.
    const isFirstResponse = !complaint.firstResponseAt && party !== "customer" && !isInternal;

    await this.prisma.complaint.update({
      where: { id: complaintId },
      data: {
        firstResponseAt: isFirstResponse ? new Date() : undefined,
        // Keep the denormalised "latest reply" fields the older screens read.
        response: party === "admin" && !isInternal ? body.trim() : undefined,
        sellerResponse: party === "seller" ? body.trim() : undefined,
        // An answered complaint that was still "open" is now being worked on.
        status: complaint.status === "open" && party !== "customer" ? "in_progress" : undefined,
      },
    });

    if (!isInternal) {
      await this.notifyParties(complaintId, "complaint:message", {
        id: complaintId,
        from: party,
        preview: body.trim().slice(0, 120),
      });
    }
    return message;
  }

  /**
   * Escalate a seller complaint to the platform.
   *
   * The third leg of the triangle: the customer raised it with the seller, the
   * seller did not settle it, and the platform now owns it. The seller keeps
   * read access — they are still party to it — but the complaint is retargeted
   * so it lands in the admin queue.
   */
  async escalate(complaintId: string, reason: string, actor: Actor) {
    const { complaint, party } = await this.authorise(complaintId, actor);

    if (complaint.target !== "seller") {
      throw new BadRequestException("This complaint is already with the platform.");
    }
    if (complaint.escalatedAt) {
      throw new BadRequestException("This complaint has already been escalated.");
    }
    // Either side may escalate: a customer being ignored, or a seller who needs
    // a decision they cannot make themselves.
    if (party !== "customer" && party !== "seller") {
      throw new ForbiddenException("Only the customer or the seller can escalate.");
    }

    const now = new Date();
    const trimmed = reason.trim();
    const updated = await this.prisma.complaint.update({
      where: { id: complaintId },
      data: {
        target: "admin",
        escalatedAt: now,
        escalatedReason: trimmed || null,
        status: complaint.status === "closed" ? "open" : complaint.status,
        // A fresh clock: the platform has not had its own chance to respond.
        slaDueAt: slaDueAt(complaint.priority, now),
        firstResponseAt: null,
      },
    });

    await this.prisma.complaintMessage.create({
      data: {
        complaintId,
        authorRole: "system",
        authorName: "CogniBazaar",
        isSystem: true,
        body: `Escalated to the platform by the ${party}.${trimmed ? ` Reason: ${trimmed}` : ""}`,
      },
    });

    await this.audit.record({
      actor: { id: actor.sub, email: actor.email, role: actor.role },
      action: "complaint.escalate",
      entity: "Complaint",
      entityId: complaintId,
      summary: `Complaint escalated to the platform by the ${party}`,
    });

    await this.notifyParties(complaintId, "complaint:escalated", { id: complaintId, reason: trimmed });
    return updated;
  }

  /**
   * Change status, including reopening.
   *
   * Reopening is a first-class move rather than an edit: a customer whose
   * problem came back keeps the whole history instead of starting again, and a
   * complaint that keeps bouncing shows up as a count.
   */
  async setStatus(complaintId: string, status: string, actor: Actor, note?: string) {
    const { complaint, party } = await this.authorise(complaintId, actor);

    if (!canTransition(complaint.status, status)) {
      throw new BadRequestException(
        `A complaint cannot move from "${complaint.status}" to "${status}".`,
      );
    }
    // A customer may reopen their own complaint but not mark it resolved — that
    // would let the queue be cleared by the person still waiting.
    if (party === "customer" && status !== "open") {
      throw new ForbiddenException("Only the seller or the platform can close a complaint.");
    }

    const reopened = isReopen(complaint.status, status);
    const updated = await this.prisma.complaint.update({
      where: { id: complaintId },
      data: {
        status,
        resolvedAt: status === "resolved" ? new Date() : status === "open" ? null : undefined,
        reopenCount: reopened ? { increment: 1 } : undefined,
        // A reopen restarts the response clock: the previous answer evidently
        // did not settle it.
        slaDueAt: reopened ? slaDueAt(complaint.priority, new Date()) : undefined,
        firstResponseAt: reopened ? null : undefined,
      },
    });

    await this.prisma.complaintMessage.create({
      data: {
        complaintId,
        authorRole: "system",
        authorName: "CogniBazaar",
        isSystem: true,
        body: reopened
          ? `Reopened by the ${party}.${note ? ` ${note}` : ""}`
          : `Marked ${status} by the ${party}.${note ? ` ${note}` : ""}`,
      },
    });

    await this.audit.record({
      actor: { id: actor.sub, email: actor.email, role: actor.role },
      action: reopened ? "complaint.reopen" : "complaint.status",
      entity: "Complaint",
      entityId: complaintId,
      summary: `Complaint → ${status} (by ${party})`,
    });

    await this.notifyParties(complaintId, "complaint:status", { id: complaintId, status, reopened });
    return updated;
  }

  /**
   * Tell everyone party to a complaint that it moved.
   *
   * Best-effort: a websocket failure must never roll back the reply that was
   * just written. Each side receives it in their own frontend — customer in the
   * storefront, seller in the portal, staff in the admin.
   */
  private async notifyParties(complaintId: string, event: string, payload: Record<string, unknown>) {
    try {
      const complaint = await this.prisma.complaint.findUnique({
        where: { id: complaintId },
        select: { userId: true, sellerId: true },
      });
      if (!complaint) return;

      this.realtime.toUser(complaint.userId, event, payload);
      this.realtime.toAdmins(event, payload);

      if (complaint.sellerId) {
        const seller = await this.prisma.seller.findUnique({
          where: { id: complaint.sellerId },
          select: { userId: true },
        });
        if (seller) this.realtime.toUser(seller.userId, event, payload);
      }
    } catch {
      // Realtime is a convenience; the data is already committed.
    }
  }

  /** Complaints assigned to a seller, for the seller portal. */
  async listForSeller(sellerUserId: string, status?: string) {
    const seller = await this.prisma.seller.findUnique({
      where: { userId: sellerUserId },
      select: { id: true },
    });
    if (!seller) return [];
    const rows = await this.prisma.complaint.findMany({
      where: { sellerId: seller.id, ...(status ? { status } : {}) },
      orderBy: [{ status: "asc" }, { createdAt: "desc" }],
      take: 200,
      include: { product: SupportService.PRODUCT_SUMMARY },
    });
    return rows.map((c) => ({ ...SupportService.withProductImage(c), sla: slaState(c) }));
  }
}

/** The product columns PRODUCT_SUMMARY selects, as leadImage() consumes them. */
type ProductSummaryRow = {
  id: string;
  title: string;
  emoji: string;
  images: string;
  categorySlug: string;
  subcategory: string;
  variants: string;
  sellerId: string;
};

/** The complaint fields the authorisation and lifecycle helpers work with. */
type ComplaintRow = {
  id: string;
  userId: string;
  sellerId: string | null;
  status: string;
  target: string;
  priority: string;
  slaDueAt: Date | null;
  firstResponseAt: Date | null;
  escalatedAt: Date | null;
};
