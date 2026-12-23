import { Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import type { CreateReleaseDto, UpdateReleaseDto } from "./dto";

@Injectable()
export class ReleasesService {
  constructor(private readonly prisma: PrismaService) {}

  list(platform?: string) {
    return this.prisma.appRelease.findMany({
      where: platform ? { platform } : {},
      orderBy: { createdAt: "desc" },
    });
  }

  async latest(platform: string) {
    const release = await this.prisma.appRelease.findFirst({
      where: { platform, channel: "stable" },
      orderBy: { createdAt: "desc" },
    });
    if (!release) throw new NotFoundException(`No release found for ${platform}`);
    return release;
  }

  create(dto: CreateReleaseDto) {
    return this.prisma.appRelease.create({ data: { ...dto, channel: dto.channel ?? "stable" } });
  }

  update(id: string, dto: UpdateReleaseDto) {
    return this.prisma.appRelease.update({ where: { id }, data: dto });
  }

  remove(id: string) {
    return this.prisma.appRelease.delete({ where: { id } });
  }
}
