import { Injectable, NotFoundException } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import type { CreateJobDto, UpdateJobDto } from "./dto";

@Injectable()
export class SchedulerService {
  constructor(private readonly prisma: PrismaService) {}

  // ── CRUD ──
  async list(status?: string, kind?: string) {
    const rows = await this.prisma.scheduledJob.findMany({
      where: { ...(status ? { status } : {}), ...(kind ? { kind } : {}) },
      orderBy: { runAt: "asc" },
    });
    return rows.map((j) => this.present(j));
  }

  async create(dto: CreateJobDto) {
    const job = await this.prisma.scheduledJob.create({
      data: this.data(dto) as Prisma.ScheduledJobUncheckedCreateInput,
    });
    return this.present(job);
  }

  async update(id: string, dto: UpdateJobDto) {
    const job = await this.prisma.scheduledJob.update({
      where: { id },
      data: this.data(dto) as Prisma.ScheduledJobUncheckedUpdateInput,
    });
    return this.present(job);
  }

  remove(id: string) {
    return this.prisma.scheduledJob.delete({ where: { id } });
  }

  // ── Execution ──
  /** Run a job now. Recurring jobs bump runAt and stay scheduled; one-shots go to done. */
  async run(id: string) {
    const job = await this.prisma.scheduledJob.findUnique({ where: { id } });
    if (!job) throw new NotFoundException("Scheduled job not found");

    const now = new Date();
    // Mark running first (audit-friendly intermediate state).
    await this.prisma.scheduledJob.update({ where: { id }, data: { status: "running" } });

    const recurs = job.recurrence && job.recurrence !== "none";
    const updated = await this.prisma.scheduledJob.update({
      where: { id },
      data: recurs
        ? { status: "scheduled", lastRunAt: now, runAt: this.bump(job.runAt, job.recurrence) }
        : { status: "done", lastRunAt: now },
    });
    return this.present(updated);
  }

  async cancel(id: string) {
    const job = await this.prisma.scheduledJob.update({
      where: { id },
      data: { status: "cancelled" },
    });
    return this.present(job);
  }

  // ── Calendar view ──
  async calendar(from?: string, to?: string) {
    const where: Prisma.ScheduledJobWhereInput = {};
    if (from || to) {
      where.runAt = {
        ...(from ? { gte: new Date(from) } : {}),
        ...(to ? { lte: new Date(to) } : {}),
      };
    }
    const rows = await this.prisma.scheduledJob.findMany({ where, orderBy: { runAt: "asc" } });
    const jobs = rows.map((j) => this.present(j));

    // Group by calendar day (YYYY-MM-DD).
    const byDay = new Map<string, ReturnType<typeof this.present>[]>();
    for (const j of jobs) {
      const key = this.dayKey(j.runAt);
      const bucket = byDay.get(key) ?? [];
      bucket.push(j);
      byDay.set(key, bucket);
    }
    const days = [...byDay.entries()]
      .map(([date, jobs]) => ({ date, jobs }))
      .sort((a, b) => a.date.localeCompare(b.date));

    // Next 5 scheduled jobs (from now), plus per-status counts.
    const now = new Date();
    const upcoming = jobs
      .filter((j) => j.status === "scheduled" && new Date(j.runAt) >= now)
      .slice(0, 5);
    const counts = this.statusCounts(jobs);

    return { days, upcoming, counts };
  }

  // ── Timeline view ──
  /** All non-cancelled jobs sorted by runAt, each tagged with a derived phase. */
  async timeline() {
    const rows = await this.prisma.scheduledJob.findMany({
      where: { status: { not: "cancelled" } },
      orderBy: { runAt: "asc" },
    });
    const now = new Date();
    return rows
      .map((j) => this.present(j))
      .map((j) => ({ ...j, phase: this.phase(j, now) }));
  }

  // ── helpers ──
  /** Map a DTO to Prisma data: ISO runAt → Date, payload object → JSON string. */
  private data(dto: CreateJobDto | UpdateJobDto) {
    const data: Record<string, unknown> = { ...dto };
    if (dto.runAt !== undefined) data.runAt = new Date(dto.runAt);
    if (dto.payload !== undefined) data.payload = JSON.stringify(dto.payload ?? {});
    return data;
  }

  /** Shape a row for responses — payload parsed back to an object. */
  private present<T extends { payload: string }>(job: T) {
    return { ...job, payload: this.parse(job.payload) };
  }

  /** Safe JSON parse → object (never throws). */
  private parse(raw: string): Record<string, unknown> {
    try {
      const v = JSON.parse(raw);
      return v && typeof v === "object" ? v : {};
    } catch {
      return {};
    }
  }

  /** Advance a date by one recurrence step. */
  private bump(runAt: Date, recurrence: string): Date {
    const d = new Date(runAt);
    if (recurrence === "daily") d.setDate(d.getDate() + 1);
    else if (recurrence === "weekly") d.setDate(d.getDate() + 7);
    else if (recurrence === "monthly") d.setMonth(d.getMonth() + 1);
    return d;
  }

  /** Date → "YYYY-MM-DD" (UTC-stable via ISO slice). */
  private dayKey(d: Date | string): string {
    return new Date(d).toISOString().slice(0, 10);
  }

  /** Tally jobs per status. */
  private statusCounts(jobs: { status: string }[]): Record<string, number> {
    const counts: Record<string, number> = {};
    for (const j of jobs) counts[j.status] = (counts[j.status] ?? 0) + 1;
    return counts;
  }

  /** Derive a timeline phase from status + runAt. */
  private phase(job: { status: string; runAt: Date | string }, now: Date): string {
    if (job.status === "done") return "done";
    if (job.status === "running") return "running";
    if (job.status === "failed") return "failed";
    // scheduled — overdue if its run time has already passed.
    return new Date(job.runAt) < now ? "overdue" : "upcoming";
  }
}
