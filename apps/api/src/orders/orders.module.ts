import { Module } from "@nestjs/common";
import { CouponsModule } from "../coupons/coupons.module";
import { DocumentsModule } from "../documents/documents.module";
import { RealtimeModule } from "../realtime/realtime.module";
import { OrdersController } from "./orders.controller";
import { OrdersService } from "./orders.service";

@Module({
  imports: [RealtimeModule, CouponsModule, DocumentsModule],
  controllers: [OrdersController],
  providers: [OrdersService],
  exports: [OrdersService],
})
export class OrdersModule {}
