import { Module } from "@nestjs/common";
import { RealtimeModule } from "../realtime/realtime.module";
import { SupportController } from "./support.controller";
import { SupportService } from "./support.service";

// RealtimeModule so complaint updates reach the customer, the seller and staff
// without any of them refreshing.
@Module({
  imports: [RealtimeModule],
  controllers: [SupportController],
  providers: [SupportService],
})
export class SupportModule {}
