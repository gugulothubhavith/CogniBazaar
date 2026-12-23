import { Injectable, Logger, type OnModuleDestroy } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import Redis from "ioredis";

/**
 * Cache with a Redis backend (ioredis) when REDIS_URL is set, and a graceful
 * in-memory TTL fallback otherwise (or if Redis is unreachable) — so the app
 * runs identically with or without a Redis server.
 */
@Injectable()
export class CacheService implements OnModuleDestroy {
  private readonly logger = new Logger("CacheService");
  private redis: Redis | null = null;
  private readonly mem = new Map<string, { value: string; expiresAt: number }>();

  constructor(config: ConfigService) {
    const url = (config.get<string>("REDIS_URL") ?? "").trim();
    if (url) {
      try {
        this.redis = new Redis(url, { maxRetriesPerRequest: 1, enableOfflineQueue: false });
        this.redis.on("error", (e) =>
          this.logger.warn(`Redis error (${e.message}) — falling back to in-memory cache`),
        );
        this.logger.log("Redis cache configured");
      } catch (e) {
        this.logger.warn(`Redis init failed (${(e as Error).message}) — using in-memory cache`);
        this.redis = null;
      }
    } else {
      this.logger.log("REDIS_URL not set — using in-memory cache");
    }
  }

  get backend(): "redis" | "memory" {
    return this.redis ? "redis" : "memory";
  }

  async get<T>(key: string): Promise<T | null> {
    try {
      if (this.redis) {
        const v = await this.redis.get(key);
        return v ? (JSON.parse(v) as T) : null;
      }
    } catch (e) {
      this.logger.warn(`cache get(${key}) failed: ${(e as Error).message}`);
    }
    const hit = this.mem.get(key);
    if (hit && hit.expiresAt > Date.now()) return JSON.parse(hit.value) as T;
    if (hit) this.mem.delete(key);
    return null;
  }

  async set(key: string, value: unknown, ttlSeconds = 60): Promise<void> {
    const serialized = JSON.stringify(value);
    try {
      if (this.redis) {
        await this.redis.set(key, serialized, "EX", ttlSeconds);
        return;
      }
    } catch (e) {
      this.logger.warn(`cache set(${key}) failed: ${(e as Error).message}`);
    }
    this.mem.set(key, { value: serialized, expiresAt: Date.now() + ttlSeconds * 1000 });
  }

  async del(key: string): Promise<void> {
    try {
      if (this.redis) {
        await this.redis.del(key);
        return;
      }
    } catch (e) {
      this.logger.warn(`cache del(${key}) failed: ${(e as Error).message}`);
    }
    this.mem.delete(key);
  }

  /** Get-or-compute: returns the cached value or runs `fn`, caches, and returns it. */
  async wrap<T>(key: string, ttlSeconds: number, fn: () => Promise<T>): Promise<T> {
    const cached = await this.get<T>(key);
    if (cached !== null) return cached;
    const fresh = await fn();
    await this.set(key, fresh, ttlSeconds);
    return fresh;
  }

  onModuleDestroy() {
    this.redis?.disconnect();
  }
}
