import { Injectable, NotFoundException } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import type { CreateSaleDto, UpdateSaleDto } from "./dto";

@Injectable()
export class SalesService {
  constructor(private readonly prisma: PrismaService) {}

  // ── Admin ──
  list() {
    return this.prisma.sale.findMany({ orderBy: { createdAt: "desc" } });
  }

  async create(dto: CreateSaleDto) {
    const base = this.slugify(dto.slug || dto.name);
    // retry with -2,-3,… on unique-slug conflicts
    for (let n = 1; ; n++) {
      const slug = n === 1 ? base : `${base}-${n}`;
      try {
        return await this.prisma.sale.create({
          data: { ...this.data(dto), slug } as Prisma.SaleUncheckedCreateInput,
        });
      } catch (e) {
        if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") continue;
        throw e;
      }
    }
  }

  update(id: string, dto: UpdateSaleDto) {
    const data = this.data(dto);
    if (dto.slug !== undefined) data.slug = this.slugify(dto.slug);
    return this.prisma.sale.update({
      where: { id },
      data: data as Prisma.SaleUncheckedUpdateInput,
    });
  }

  remove(id: string) {
    return this.prisma.sale.delete({ where: { id } });
  }

  // status flips active to mirror "active" state
  setStatus(id: string, status: string) {
    return this.prisma.sale.update({
      where: { id },
      data: { status, active: status === "active" },
    });
  }

  // ── Public ──
  /** Sales live right now — status active, flagged active, inside any date window. */
  async active() {
    const now = new Date();
    const sales = await this.prisma.sale.findMany({
      where: { OR: [{ status: "active" }, { active: true }] },
      orderBy: { createdAt: "desc" },
    });
    return sales.filter(
      (s) => (!s.startsAt || s.startsAt <= now) && (!s.endsAt || s.endsAt >= now),
    );
  }

  /** Powers the custom landing page. */
  async bySlug(slug: string) {
    const sale = await this.prisma.sale.findUnique({ where: { slug } });
    if (!sale) throw new NotFoundException("Sale not found");
    return sale;
  }

  // ── helpers ──
  private slugify(input: string) {
    return input
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
  }

  private data(dto: CreateSaleDto | UpdateSaleDto) {
    const data: Record<string, unknown> = { ...dto };
    if (dto.startsAt !== undefined) data.startsAt = dto.startsAt ? new Date(dto.startsAt) : null;
    if (dto.endsAt !== undefined) data.endsAt = dto.endsAt ? new Date(dto.endsAt) : null;
    return data;
  }
}
