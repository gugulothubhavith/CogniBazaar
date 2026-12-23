import { Module } from "@nestjs/common";
import { CacheModule } from "../../cache/cache.module";
import { RedisThrottlerStorage } from "./redis-throttler.storage";

/**
 * Supplies the Redis-backed rate-limit storage.
 *
 * Exists as its own module because `ThrottlerModule.forRootAsync` resolves its
 * factory dependencies in a separate injector context — a provider declared in
 * `AppModule` is not visible there, so the storage has to arrive through an
 * imported, exporting module.
 */
@Module({
  imports: [CacheModule],
  providers: [RedisThrottlerStorage],
  exports: [RedisThrottlerStorage],
})
export class RateLimitModule {}
