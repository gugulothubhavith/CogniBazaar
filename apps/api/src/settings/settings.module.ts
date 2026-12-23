import { Global, Module } from "@nestjs/common";
import { RealtimeModule } from "../realtime/realtime.module";
import { SettingsController } from "./settings.controller";
import { SettingsService } from "./settings.service";

/** Global so Orders, Sellers & Subscriptions can read config without re-importing. */
@Global()
@Module({
  imports: [RealtimeModule],
  controllers: [SettingsController],
  providers: [SettingsService],
  exports: [SettingsService],
})
export class SettingsModule {}
