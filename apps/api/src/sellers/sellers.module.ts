import { Module } from "@nestjs/common";
import { DocumentsModule } from "../documents/documents.module";
import { RealtimeModule } from "../realtime/realtime.module";
import { SubscriptionsModule } from "../subscriptions/subscriptions.module";
import { SellersController } from "./sellers.controller";
import { SellersService } from "./sellers.service";

@Module({
  imports: [SubscriptionsModule, DocumentsModule, RealtimeModule],
  controllers: [SellersController],
  providers: [SellersService],
})
export class SellersModule {}
