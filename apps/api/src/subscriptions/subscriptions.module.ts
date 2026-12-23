import { Module } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { CouponsModule } from "../coupons/coupons.module";
import { GatewayModule } from "../payments/gateway.module";
import { RealtimeModule } from "../realtime/realtime.module";
import { PAYMENT_PROVIDER, createPaymentProvider } from "./payment.provider";
import { SubscriptionsController } from "./subscriptions.controller";
import { SubscriptionsService } from "./subscriptions.service";

@Module({
  imports: [CouponsModule, GatewayModule, RealtimeModule],
  controllers: [SubscriptionsController],
  providers: [
    SubscriptionsService,
    {
      provide: PAYMENT_PROVIDER,
      inject: [ConfigService],
      useFactory: (config: ConfigService) => createPaymentProvider(config),
    },
  ],
  exports: [SubscriptionsService],
})
export class SubscriptionsModule {}
