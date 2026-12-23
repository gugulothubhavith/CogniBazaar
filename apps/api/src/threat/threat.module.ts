import { type MiddlewareConsumer, Module, type NestModule } from "@nestjs/common";
import { RealtimeModule } from "../realtime/realtime.module";
import { AttackDetectionMiddleware } from "./attack-detection.middleware";
import { DefenseService } from "./defense.service";
import { ThreatController } from "./threat.controller";
import { ThreatService } from "./threat.service";

// Self-contained Threat Response Engine. Wire into AppModule by importing this.
@Module({
  imports: [RealtimeModule],
  controllers: [ThreatController],
  providers: [DefenseService, ThreatService, AttackDetectionMiddleware],
  exports: [DefenseService, ThreatService],
})
export class ThreatModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(AttackDetectionMiddleware).forRoutes("*");
  }
}
