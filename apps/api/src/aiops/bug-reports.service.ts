import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { AuditService } from "../audit/audit.service";
import { PrismaService } from "../prisma/prisma.service";

type Actor = { sub: string; email: string; role: string };

export const BUG_STATUSES = [
  "new",
  "triaged",
  "in_progress",
  "resolved",
  "wont_fix",
  "duplicate",
] as const;
export type BugStatus = (typeof BUG_STATUSES)[number];

export const BUG_SEVERITIES = ["low", "medium", "high", "critical"] as const;

/**
 * Human-filed bug reports.
 *
 * The existing "Report a bug" flow posted into the complaints queue with a
 * topic of "Bug report", which meant engineering bugs sat behind refund
 * requests and arrived without a URL, a browser, or any way to reproduce them.
 * This is a separate queue with the context attached.
 */
@Injectable()
export class BugReportsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async create(input: {
    userId: string | null;
    title: string;
    description: string;
    steps?: string;
    expected?: string;
    actual?: string;
    severity?: string;
    area?: string;
    url?: string;
    userAgent?: string;
    viewport?: string;
    appVersion?: string;
    consoleLog?: unknown[];
  }) {
    if (!input.title.trim() || !input.description.trim()) {
      throw new BadRequestException("A title and a description are both needed.");
    }

    return this.prisma.bugReport.create({
      data: {
        userId: input.userId,
        title: input.title.trim().slice(0, 200),
        description: input.description.trim().slice(0, 5000),
        steps: input.steps?.trim().slice(0, 3000) || null,
        expected: input.expected?.trim().slice(0, 1000) || null,
        actual: input.actual?.trim().slice(0, 1000) || null,
        severity: BUG_SEVERITIES.includes(input.severity as never) ? (input.severity as string) : "medium",
        area: input.area?.slice(0, 40) || "other",
        url: input.url?.slice(0, 500) || null,
        userAgent: input.userAgent?.slice(0, 300) || null,
        viewport: input.viewport?.slice(0, 40) || null,
        appVersion: input.appVersion?.slice(0, 40) || null,
        // Capped hard: the widget sends recent console errors, and an
        // error-loop page could otherwise post megabytes of repeated stacks.
        consoleLog: JSON.stringify((input.consoleLog ?? []).slice(0, 20)).slice(0, 8000),
      },
    });
  }

  /** The reporter's own reports, so they can see what happened to them. */
  mine(userId: string) {
    return this.prisma.bugReport.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: 50,
      select: {
        id: true,
        title: true,
        // The reporter's own words and the page they were on. Both are their own
        // submission, so there is nothing to withhold — and without them the
        // tracking page cannot tell two reports apart.
        description: true,
        url: true,
        severity: true,
        area: true,
        status: true,
        resolution: true,
        createdAt: true,
        updatedAt: true,
      },
    });
  }

  /** The admin triage queue. */
  async list(filter: { status?: string; severity?: string } = {}) {
    const rows = await this.prisma.bugReport.findMany({
      where: {
        ...(filter.status ? { status: filter.status } : {}),
        ...(filter.severity ? { severity: filter.severity } : {}),
      },
      include: { user: { select: { id: true, name: true, email: true } } },
      // Newest first within status, so an untouched "new" critical does not
      // sink below older triaged noise.
      orderBy: [{ status: "asc" }, { createdAt: "desc" }],
      take: 300,
    });

    return rows.map((r) => ({
      ...r,
      consoleLog: safeParse(r.consoleLog),
      reporter: r.user ? { name: r.user.name, email: r.user.email } : null,
      user: undefined,
    }));
  }

  async stats() {
    const [total, open, critical] = await Promise.all([
      this.prisma.bugReport.count(),
      this.prisma.bugReport.count({ where: { status: { in: ["new", "triaged", "in_progress"] } } }),
      this.prisma.bugReport.count({
        where: { severity: "critical", status: { notIn: ["resolved", "wont_fix", "duplicate"] } },
      }),
    ]);
    return { total, open, critical };
  }

  async update(
    id: string,
    patch: { status?: string; severity?: string; resolution?: string; duplicateOf?: string },
    actor: Actor,
    ip?: string | null,
  ) {
    const existing = await this.prisma.bugReport.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException("Bug report not found");

    if (patch.status && !BUG_STATUSES.includes(patch.status as BugStatus)) {
      throw new BadRequestException(`Unknown status "${patch.status}"`);
    }
    // Marking something a duplicate without saying of what leaves the reporter
    // with a closed ticket and nowhere to follow.
    if (patch.status === "duplicate" && !patch.duplicateOf && !existing.duplicateOf) {
      throw new BadRequestException("Say which report this duplicates.");
    }

    const updated = await this.prisma.bugReport.update({
      where: { id },
      data: {
        status: patch.status,
        severity: patch.severity,
        // Written back to the reporter's view, so a closed report explains
        // itself rather than just going quiet.
        resolution: patch.resolution?.trim().slice(0, 2000),
        duplicateOf: patch.duplicateOf,
      },
    });

    await this.audit.record({
      actor: { id: actor.sub, email: actor.email, role: actor.role },
      action: "bug.update",
      entity: "BugReport",
      entityId: id,
      summary: `Bug "${existing.title.slice(0, 60)}" → ${updated.status}`,
      ip,
    });
    return updated;
  }
}

function safeParse(raw: string): unknown[] {
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}
