import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { AuditService } from "../audit/audit.service";
import { PrismaService } from "../prisma/prisma.service";
import { SettingsService } from "../settings/settings.service";
import { awaitingConfirmation, effectiveDeliveredAt } from "../orders/delivery-confirmation";
import {
  type ReturnReason,
  type ReturnStatus,
  type ReturnType,
  type ReturnsPolicy,
  canActorTransition,
  canTransition,
  checkEligibility,
  normaliseReturnsPolicy,
  windowEndsAt,
} from "./returns-policy";

/** Item summary shared by every returns surface. */
const ITEM_INCLUDE = {
  product: { select: { id: true, title: true, emoji: true, images: true, categorySlug: true } },
} as const;

@Injectable()
export class ReturnsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly settings: SettingsService,
    private readonly audit: AuditService,
  ) {}

  async policy(): Promise<ReturnsPolicy> {
    return normaliseReturnsPolicy(await this.settings.get("returns_policy"));
  }

  /**
   * What this customer may do with the items they have bought.
   *
   * One endpoint rather than a "did I buy this" boolean plus a separate window
   * check: the storefront needs both answers together to decide whether to offer
   * a return, a replacement, or an explanation of why neither is available.
   */
  async eligibilityForProduct(userId: string, productId: string) {
    const policy = await this.policy();
    const items = await this.prisma.orderItem.findMany({
      where: { productId, order: { userId } },
      include: {
        ...ITEM_INCLUDE,
        order: {
          select: {
            id: true,
            status: true,
            deliveredAt: true,
            deliveryClaimedAt: true,
            deliveryConfirmedAt: true,
            createdAt: true,
          },
        },
      },
      orderBy: { id: "desc" },
      take: 20,
    });

    if (items.length === 0) {
      return { purchased: false, canComplain: false, items: [] as unknown[] };
    }

    // One query for every existing request rather than one per item.
    const existing = await this.prisma.returnRequest.findMany({
      where: { orderItemId: { in: items.map((i) => i.id) } },
      select: { orderItemId: true, status: true, type: true, id: true },
    });
    const byItem = new Map(existing.map((r) => [r.orderItemId, r]));

    const now = new Date();
    return {
      purchased: true,
      // Having bought it at all is what earns the right to complain about it.
      canComplain: true,
      items: items.map((item) => {
        const prior = byItem.get(item.id);
        const shared = {
          orderStatus: item.order.status,
          // Not the raw column: a seller's unconfirmed claim must not start the
          // clock. See orders/delivery-confirmation.ts.
          deliveredAt: effectiveDeliveredAt(item.order, now),
          categorySlug: item.product?.categorySlug,
          existingStatus: (prior?.status as ReturnStatus | undefined) ?? null,
          now,
          policy,
        };
        return {
          orderItemId: item.id,
          orderId: item.order.id,
          title: item.title,
          image: item.image,
          emoji: item.emoji,
          orderedAt: item.order.createdAt,
          deliveredAt: effectiveDeliveredAt(item.order, now),
          awaitingConfirmation: awaitingConfirmation(item.order, now),
          orderStatus: item.order.status,
          existingRequest: prior ? { id: prior.id, status: prior.status, type: prior.type } : null,
          returnEligibility: checkEligibility({ ...shared, type: "return" }),
          replacementEligibility: checkEligibility({ ...shared, type: "replacement" }),
        };
      }),
    };
  }

  /** Raise a return or replacement for one order line. */
  async request(
    userId: string,
    dto: { orderItemId: string; type: ReturnType; reason: ReturnReason; note?: string },
  ) {
    const item = await this.prisma.orderItem.findUnique({
      where: { id: dto.orderItemId },
      include: {
        ...ITEM_INCLUDE,
        order: {
          select: {
            id: true,
            userId: true,
            status: true,
            deliveredAt: true,
            deliveryClaimedAt: true,
            deliveryConfirmedAt: true,
            sellerId: true,
          },
        },
      },
    });
    if (!item) throw new NotFoundException("That order item does not exist.");

    // Ownership before anything else. Without it, a guessed id would let one
    // customer raise returns against another customer's order — and the refund
    // would follow the order, not the requester.
    if (item.order.userId !== userId) {
      throw new ForbiddenException("That item is not on one of your orders.");
    }

    const policy = await this.policy();
    const prior = await this.prisma.returnRequest.findFirst({
      where: { orderItemId: item.id },
      orderBy: { createdAt: "desc" },
      select: { status: true },
    });

    const eligibility = checkEligibility({
      type: dto.type,
      reason: dto.reason,
      orderStatus: item.order.status,
      deliveredAt: effectiveDeliveredAt(item.order, new Date()),
      categorySlug: item.product?.categorySlug,
      existingStatus: (prior?.status as ReturnStatus | undefined) ?? null,
      now: new Date(),
      policy,
    });
    // Re-checked here even though the UI already asked: the endpoint is reachable
    // directly, and the window may have closed between the page loading and the
    // form being submitted.
    if (!eligibility.eligible) throw new BadRequestException(eligibility.reason);

    const created = await this.prisma.returnRequest.create({
      data: {
        userId,
        orderId: item.order.id,
        orderItemId: item.id,
        productId: item.productId,
        sellerId: item.order.sellerId,
        type: dto.type,
        reason: dto.reason,
        note: dto.note,
        // Frozen, not recomputed. An operator who shortens the window next month
        // must not retroactively put an in-flight request out of time, and a
        // dispute later needs the rule that actually applied.
        windowEndsAt: (() => {
          const delivered = effectiveDeliveredAt(item.order, new Date());
          return delivered ? windowEndsAt(delivered, dto.type, policy) : null;
        })(),
        policyDays:
          dto.type === "replacement" ? policy.replacementWindowDays : policy.returnWindowDays,
      },
    });

    await this.addEvent(created.id, {
      actorRole: "customer",
      actorId: userId,
      actorName: "Customer",
      status: "requested",
      note: dto.note ?? null,
    });

    return created;
  }

  /** Move a request along, with the transition table and actor rules enforced. */
  async transition(
    actor: { id: string; role: "customer" | "seller" | "admin"; name: string },
    id: string,
    to: ReturnStatus,
    note?: string,
  ) {
    const request = await this.prisma.returnRequest.findUnique({ where: { id } });
    if (!request) throw new NotFoundException("Return request not found.");

    if (actor.role === "customer" && request.userId !== actor.id) {
      throw new ForbiddenException("That request is not yours.");
    }
    if (actor.role === "seller") {
      const seller = await this.prisma.seller.findUnique({
        where: { userId: actor.id },
        select: { id: true },
      });
      if (!seller || seller.id !== request.sellerId) {
        throw new ForbiddenException("That request is not for one of your orders.");
      }
    }

    if (!canActorTransition(actor.role, to)) {
      throw new ForbiddenException(`A ${actor.role} cannot move a request to "${to}".`);
    }
    if (!canTransition(request.status as ReturnStatus, to)) {
      throw new BadRequestException(`A ${request.status} request cannot become ${to}.`);
    }

    const now = new Date();
    const updated = await this.prisma.returnRequest.update({
      where: { id },
      data: {
        status: to,
        ...(to === "approved" || to === "rejected"
          ? { decidedAt: now, decidedById: actor.id, decisionNote: note }
          : {}),
        ...(to === "refunded" ? { refundedAt: now } : {}),
      },
    });

    await this.addEvent(id, {
      actorRole: actor.role,
      actorId: actor.id,
      actorName: actor.name,
      status: to,
      note: note ?? null,
    });

    // Staff decisions are audited; a customer withdrawing their own request is
    // not a privileged action and does not belong in the tamper-evident trail.
    if (actor.role !== "customer") {
      await this.audit.record({
        actor: { id: actor.id, role: actor.role },
        action: `return.${to}`,
        entity: "ReturnRequest",
        entityId: id,
        summary: `${actor.name} marked return ${id} as ${to}`,
      });
    }

    return updated;
  }

  listMine(userId: string) {
    return this.prisma.returnRequest.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      include: { ...ITEM_INCLUDE, events: { orderBy: { createdAt: "asc" } } },
    });
  }

  listAll(status?: string, sellerId?: string) {
    return this.prisma.returnRequest.findMany({
      where: { ...(status ? { status } : {}), ...(sellerId ? { sellerId } : {}) },
      orderBy: [{ status: "asc" }, { createdAt: "desc" }],
      take: 300,
      include: { ...ITEM_INCLUDE, events: { orderBy: { createdAt: "asc" } } },
    });
  }

  async listForSeller(userId: string, status?: string) {
    const seller = await this.prisma.seller.findUnique({
      where: { userId },
      select: { id: true },
    });
    if (!seller) return [];
    return this.listAll(status, seller.id);
  }

  private addEvent(
    returnId: string,
    event: {
      actorRole: string;
      actorId: string | null;
      actorName: string;
      status: string;
      note: string | null;
    },
  ) {
    return this.prisma.returnEvent.create({ data: { returnId, ...event } });
  }
}
