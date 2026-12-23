import { Module } from "@nestjs/common";
import { AiosController } from "./aios.controller";
import { AiosService } from "./aios.service";

@Module({
  controllers: [AiosController],
  providers: [AiosService],
})
export class AiosModule {}
