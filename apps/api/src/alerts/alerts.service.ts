import { Injectable, NotFoundException } from "@nestjs/common";
import { NotificationsService } from "../notifications/notifications.service";
import { PrismaService } from "../prisma/prisma.service";
import type { CreateAlertDto } from "./dto";

@Injectable()
export class AlertsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  async create(userId: string, dto: CreateAlertDto) {
    const product = await this.prisma.product.findUnique({ where: { id: dto.productId } });
    if (!product) throw new NotFoundException("Product not found");
    const channels = (dto.channels ?? "in_app,email,sms").trim();
    // One alert per (user, product) — re-creating updates the target.
    return this.prisma.priceAlert.upsert({
      where: { userId_productId: { userId, productId: dto.productId } },
      update: { targetPrice: dto.targetPrice, channels, status: "active", triggeredAt: null },
      create: {
        userId,
        productId: dto.productId,
        productTitle: product.title,
        targetPrice: dto.targetPrice,
        lastPrice: product.price,
        channels,
        status: "active",
      },
    });
  }

  listMine(userId: string) {
    return this.prisma.priceAlert.findMany({ where: { userId }, orderBy: { createdAt: "desc" } });
  }

  async cancel(id: string, userId: string) {
    const alert = await this.prisma.priceAlert.findUnique({ where: { id } });
    if (!alert || alert.userId !== userId) throw new NotFoundException("Alert not found");
    await this.prisma.priceAlert.delete({ where: { id } });
    return { ok: true };
  }

  /**
   * Scan active alerts and fire multi-channel notifications for any whose
   * product price has fallen to/below the target. Idempotent: triggered alerts
   * are marked so they don't re-fire. Call from a cron/job or the admin button.
   */
  async check() {
    const active = await this.prisma.priceAlert.findMany({ where: { status: "active" } });
    let triggered = 0;
    for (const alert of active) {
      const product = await this.prisma.product.findUnique({ where: { id: alert.productId } });
      if (!product) continue;
      if (product.price <= alert.targetPrice) {
        await this.fire(alert.userId, alert.channels, product.title, product.price, alert.productId);
        await this.prisma.priceAlert.update({
          where: { id: alert.id },
          data: { status: "triggered", triggeredAt: new Date(), lastPrice: product.price },
        });
        triggered++;
      }
    }
    return { scanned: active.length, triggered };
  }

  private async fire(userId: string, channels: string, title: string, price: number, productId: string) {
    const list = channels.split(",").map((c) => c.trim()).filter(Boolean);
    const body = `Price dropped to ₹${price.toLocaleString("en-IN")} — buy now before it changes.`;
    for (const channel of list) {
      await this.notifications.send({
        userId,
        channel,
        type: "promo",
        title: `Price drop: ${title}`,
        body,
        href: `/product/${productId}`,
      });
    }
  }
}
