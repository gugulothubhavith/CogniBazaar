import { Global, Module } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { CacheService } from "./cache.service";
import { REDIS_CLIENT, redisProvider } from "./redis.provider";

/**
 * Global so any module can inject `CacheService` or the shared `REDIS_CLIENT`
 * connection (the rate-limit storage does) without re-importing.
 */
@Global()
@Module({
  providers: [CacheService, { ...redisProvider, inject: [ConfigService] }],
  exports: [CacheService, REDIS_CLIENT],
})
export class CacheModule {}
