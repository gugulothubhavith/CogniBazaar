import { Inject, Injectable, Logger, type OnModuleDestroy } from "@nestjs/common";
import type { ThrottlerStorage } from "@nestjs/throttler";
import type { ThrottlerStorageRecord } from "@nestjs/throttler/dist/throttler-storage-record.interface";
import type Redis from "ioredis";
import { REDIS_CLIENT } from "../../cache/redis.provider";

/**
 * Rate-limit counters in Redis, shared across every API instance.
 *
 * The default `@nestjs/throttler` storage is an in-process Map. Behind two API
 * instances that silently doubles every quota — a brute-force limit of 5
 * attempts becomes 10 — and every deploy resets all counters, handing attackers
 * a clean slate. Moving the counters to Redis makes the published limits the
 * real limits.
 *
 * Falls back to an in-process Map when `REDIS_URL` is unset, so local single
 * instance development needs no Redis.
 */
@Injectable()
export class RedisThrottlerStorage implements ThrottlerStorage, OnModuleDestroy {
  private readonly logger = new Logger("ThrottlerStorage");
  private readonly memory = new Map<string, { count: number; expiresAt: number; blockedUntil: number }>();

  constructor(@Inject(REDIS_CLIENT) private readonly redis: Redis | null) {
    this.logger.log(
      redis ? "rate limits backed by Redis (shared)" : "rate limits in-process (single instance only)",
    );
  }

  async increment(
    key: string,
    ttl: number,
    limit: number,
    blockDuration: number,
    throttlerName: string,
  ): Promise<ThrottlerStorageRecord> {
    const namespaced = `throttle:${throttlerName}:${key}`;
    if (!this.redis) return this.incrementInMemory(namespaced, ttl, limit, blockDuration);

    try {
      const blockKey = `${namespaced}:blocked`;
      const blockedTtl = await this.redis.pttl(blockKey);
      // pttl returns -2 when the key is absent, -1 when it has no expiry.
      if (blockedTtl > 0) {
        return {
          totalHits: limit + 1,
          timeToExpire: Math.ceil(blockedTtl / 1000),
          isBlocked: true,
          timeToBlockExpire: Math.ceil(blockedTtl / 1000),
        };
      }

      // INCR then set the expiry only on first write, so a burst cannot keep
      // pushing the window forward and escape the limit indefinitely.
      const pipeline = this.redis.multi();
      pipeline.incr(namespaced);
      pipeline.pttl(namespaced);
      const results = await pipeline.exec();
      const totalHits = Number(results?.[0]?.[1] ?? 1);
      let remainingMs = Number(results?.[1]?.[1] ?? -1);

      if (remainingMs < 0) {
        await this.redis.pexpire(namespaced, ttl);
        remainingMs = ttl;
      }

      const isBlocked = totalHits > limit;
      if (isBlocked && blockDuration > 0) {
        await this.redis.set(blockKey, "1", "PX", blockDuration);
        return {
          totalHits,
          timeToExpire: Math.ceil(blockDuration / 1000),
          isBlocked: true,
          timeToBlockExpire: Math.ceil(blockDuration / 1000),
        };
      }

      return {
        totalHits,
        timeToExpire: Math.ceil(remainingMs / 1000),
        isBlocked,
        timeToBlockExpire: 0,
      };
    } catch (err) {
      // A Redis outage must not lock everyone out or throw on every request —
      // fall back to the in-process counter for this call.
      this.logger.warn(`Redis throttle failed, using in-process counter: ${(err as Error).message}`);
      return this.incrementInMemory(namespaced, ttl, limit, blockDuration);
    }
  }

  private incrementInMemory(
    key: string,
    ttl: number,
    limit: number,
    blockDuration: number,
  ): ThrottlerStorageRecord {
    const now = Date.now();
    const existing = this.memory.get(key);

    if (existing && existing.blockedUntil > now) {
      const seconds = Math.ceil((existing.blockedUntil - now) / 1000);
      return { totalHits: limit + 1, timeToExpire: seconds, isBlocked: true, timeToBlockExpire: seconds };
    }

    if (!existing || existing.expiresAt <= now) {
      this.memory.set(key, { count: 1, expiresAt: now + ttl, blockedUntil: 0 });
      return { totalHits: 1, timeToExpire: Math.ceil(ttl / 1000), isBlocked: false, timeToBlockExpire: 0 };
    }

    existing.count += 1;
    const isBlocked = existing.count > limit;
    if (isBlocked && blockDuration > 0) existing.blockedUntil = now + blockDuration;

    return {
      totalHits: existing.count,
      timeToExpire: Math.ceil((existing.expiresAt - now) / 1000),
      isBlocked,
      timeToBlockExpire: isBlocked ? Math.ceil(blockDuration / 1000) : 0,
    };
  }

  onModuleDestroy(): void {
    this.memory.clear();
  }
}
