import { Global, Module } from "@nestjs/common";
import { EmbeddingService } from "./embedding.service";

/** Global so both catalog (write-time indexing) and AI (search) share one encoder. */
@Global()
@Module({
  providers: [EmbeddingService],
  exports: [EmbeddingService],
})
export class EmbeddingModule {}
