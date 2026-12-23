import { Injectable, type OnModuleDestroy, type OnModuleInit } from "@nestjs/common";
import { PrismaClient } from "@prisma/client";

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  async onModuleInit() {
    await this.$connect();
  }

  // Close DB connections cleanly on shutdown (paired with app.enableShutdownHooks()).
  async onModuleDestroy() {
    await this.$disconnect();
  }
}
