import { Module } from "@nestjs/common";
import { DeliveryService } from "./delivery.service";
import { NotificationsController } from "./notifications.controller";
import { NotificationsService } from "./notifications.service";
import { PreferencesService } from "./preferences.service";

@Module({
  controllers: [NotificationsController],
  providers: [NotificationsService, DeliveryService, PreferencesService],
  exports: [NotificationsService, DeliveryService, PreferencesService],
})
export class NotificationsModule {}
