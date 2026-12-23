import { Injectable, Logger } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";

export type AuditActor = {
  id?: string | null;
  email?: string | null;
  role?: string | null;
} | null;

export type AuditEntry = {
  actor?: AuditActor;
  action: string;
  entity: string;
  entityId?: string | null;
  summary?: string;
  meta?: Record<string, unknown>;
  ip?: string | null;
};

/**
 * Append-only trail of privileged mutations (admin/seller writes, moderation,
 * role changes). Writes are best-effort: auditing must never break the request
 * path, so failures are logged and swallowed.
 */
@Injectable()
export class AuditService {
  private readonly logger = new Logger("Audit");

  constructor(private readonly prisma: PrismaService) {}

  async record(entry: AuditEntry): Promise<void> {
    try {
      await this.prisma.auditLog.create({
        data: {
          actorId: entry.actor?.id ?? null,
          actorEmail: entry.actor?.email ?? null,
          actorRole: entry.actor?.role ?? null,
          action: entry.action,
          entity: entry.entity,
          entityId: entry.entityId ?? null,
          summary: entry.summary ?? null,
          meta: JSON.stringify(entry.meta ?? {}),
          ip: entry.ip ?? null,
        },
      });
    } catch (e) {
      this.logger.warn(`audit write failed (${entry.action}): ${(e as Error).message}`);
    }
  }

  async list(opts: { entity?: string; actorId?: string; limit?: number } = {}) {
    const rows = await this.prisma.auditLog.findMany({
      where: {
        ...(opts.entity ? { entity: opts.entity } : {}),
        ...(opts.actorId ? { actorId: opts.actorId } : {}),
      },
      orderBy: { createdAt: "desc" },
      take: Math.min(opts.limit ?? 100, 500),
    });
    return rows.map((r) => ({ ...r, meta: this.safeJson(r.meta) }));
  }

  private safeJson(s: string): Record<string, unknown> {
    try {
      return JSON.parse(s) as Record<string, unknown>;
    } catch {
      return {};
    }
  }
}
