import { Injectable } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { AuditService } from "../audit/audit.service";
import type { Actor } from "../catalog/catalog.service";
import { PrismaService } from "../prisma/prisma.service";
import { DeliveryService } from "./delivery.service";
import type { BroadcastDto, CreateTemplateDto, UpdateTemplateDto } from "./dto";

@Injectable()
export class NotificationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly delivery: DeliveryService,
  ) {}

  // ── In-app notification center (per user + broadcasts) ──
  listForUser(userId: string, unreadOnly = false) {
    const where: Prisma.NotificationWhereInput = {
      OR: [{ userId }, { userId: null }],
      ...(unreadOnly ? { read: false } : {}),
    };
    return this.prisma.notification.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: 100,
    });
  }

  async unreadCount(userId: string) {
    const count = await this.prisma.notification.count({
      where: { OR: [{ userId }, { userId: null }], read: false },
    });
    return { count };
  }

  async markRead(id: string) {
    await this.prisma.notification.update({ where: { id }, data: { read: true } });
    return { ok: true };
  }

  async markAllRead(userId: string) {
    await this.prisma.notification.updateMany({
      where: { OR: [{ userId }, { userId: null }], read: false },
      data: { read: true },
    });
    return { ok: true };
  }

  // ── Send / broadcast (admin) ──
  // In the demo all channels persist an in-app record; email/push/sms/whatsapp
  // are logged as "delivered" rather than calling a real provider.
  async send(dto: BroadcastDto, actor?: Actor) {
    const channel = dto.channel ?? "in_app";
    const created = await this.prisma.notification.create({
      data: {
        userId: dto.userId ?? null,
        channel,
        type: dto.type ?? "system",
        title: dto.title,
        body: dto.body,
        href: dto.href,
      },
    });
    // Real delivery via the provider adapters (email/SMS/WhatsApp/push).
    // In-app is already covered by the persisted record above. Sends to a
    // specific user; broadcasts (userId null) stay in-app only.
    if (channel !== "in_app") {
      await this.delivery.deliver(channel, dto.userId ?? null, dto.title, dto.body);
    }
    await this.audit.record({
      actor: actor ? { id: actor.sub, email: actor.email, role: actor.role } : null,
      action: "notification.send",
      entity: "Notification",
      entityId: created.id,
      summary: `Sent ${channel} "${dto.title}"${dto.userId ? "" : " (broadcast)"}`,
    });
    return created;
  }

  // ── Template manager (admin) ──
  listTemplates(category?: string) {
    return this.prisma.notificationTemplate.findMany({
      where: category ? { category } : {},
      orderBy: [{ category: "asc" }, { name: "asc" }],
    });
  }
  createTemplate(dto: CreateTemplateDto) {
    return this.prisma.notificationTemplate.create({ data: dto });
  }
  updateTemplate(id: string, dto: UpdateTemplateDto) {
    return this.prisma.notificationTemplate.update({ where: { id }, data: dto });
  }
  deleteTemplate(id: string) {
    return this.prisma.notificationTemplate.delete({ where: { id } });
  }
}
