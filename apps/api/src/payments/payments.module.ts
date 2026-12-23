import { Module } from "@nestjs/common";
import { CouponsModule } from "../coupons/coupons.module";
import { OrdersModule } from "../orders/orders.module";
import { RealtimeModule } from "../realtime/realtime.module";
import { SubscriptionsModule } from "../subscriptions/subscriptions.module";
import { GatewayModule } from "./gateway.module";
import { PaymentsController } from "./payments.controller";
import { PaymentsService } from "./payments.service";

/**
 * Real-time customer order payments (pay-before-placing). Reuses the shared
 * GatewayModule client and SubscriptionsModule so the single /payments/webhook
 * can finalize both orders and plan checkouts.
 */
@Module({
  imports: [GatewayModule, OrdersModule, CouponsModule, RealtimeModule, SubscriptionsModule],
  controllers: [PaymentsController],
  providers: [PaymentsService],
})
export class PaymentsModule {}
