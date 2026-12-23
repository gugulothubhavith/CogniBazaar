import { Logger } from "@nestjs/common";
import type { ConfigService } from "@nestjs/config";
import Redis, { type RedisOptions } from "ioredis";

/**
 * Shared Redis connection factory.
 *
 * Three subsystems need Redis and each needs its own connection semantics:
 *
 *  - **Cache** (`CacheService`) — ordinary command connection.
 *  - **Rate limiting** (`RedisThrottlerStorage`) — ordinary command connection,
 *    but must be shared across API instances or limits are per-process and a
 *    two-instance deployment silently doubles every quota.
 *  - **Socket.IO fan-out** — the pub/sub adapter needs *two dedicated*
 *    connections. A connection in subscriber mode cannot issue normal commands,
 *    so these can never be shared with the cache.
 *
 * Every consumer degrades gracefully when `REDIS_URL` is unset: the platform
 * still runs single-instance, it just loses cross-instance coordination.
 */

export const REDIS_CLIENT = Symbol("REDIS_CLIENT");

/** Connection options tuned so a Redis outage degrades rather than hangs requests. */
export const REDIS_OPTIONS: RedisOptions = {
  // Fail fast instead of queueing commands forever behind a dead server.
  maxRetriesPerRequest: 1,
  enableOfflineQueue: false,
  // Back off quickly, then settle — a tight retry loop against a down Redis
  // floods the logs and burns CPU.
  retryStrategy: (times) => Math.min(times * 200, 5000),
};

/**
 * Options for long-lived pub/sub connections.
 *
 * The offline queue stays ENABLED here, unlike the request-path options above:
 * a pub/sub client must be able to issue SUBSCRIBE while still connecting, and
 * must re-queue rather than throw during a brief reconnect — otherwise a blip
 * silently drops the subscription and realtime stops working with no error.
 */
export const REDIS_PUBSUB_OPTIONS: RedisOptions = {
  maxRetriesPerRequest: null,
  enableOfflineQueue: true,
  retryStrategy: (times) => Math.min(times * 200, 5000),
};

/** Create a connection, or return null when Redis is not configured. */
export function createRedis(
  url: string,
  label: string,
  logger: Logger,
  options: RedisOptions = REDIS_OPTIONS,
): Redis | null {
  const trimmed = url.trim();
  if (!trimmed) return null;
  try {
    const client = new Redis(trimmed, options);
    client.on("error", (e) => logger.warn(`Redis ${label} error: ${e.message}`));
    return client;
  } catch (e) {
    logger.warn(`Redis ${label} init failed: ${(e as Error).message}`);
    return null;
  }
}

/**
 * Resolve once the connection is usable, or false if it isn't within `timeoutMs`.
 *
 * A freshly constructed ioredis client is still connecting, so issuing a command
 * immediately fails with "Stream isn't writeable" when the offline queue is off.
 */
export function waitForReady(client: Redis, timeoutMs = 5000): Promise<boolean> {
  if (client.status === "ready") return Promise.resolve(true);
  return new Promise((resolve) => {
    const finish = (ok: boolean) => {
      clearTimeout(timer);
      client.off("ready", onReady);
      client.off("error", onError);
      resolve(ok);
    };
    const onReady = () => finish(true);
    const onError = () => finish(false);
    const timer = setTimeout(() => finish(false), timeoutMs);
    client.once("ready", onReady);
    client.once("error", onError);
  });
}

/**
 * Nest provider exposing one shared command connection, or `null` when
 * `REDIS_URL` is unset. Injected with `@Inject(REDIS_CLIENT)`.
 */
export const redisProvider = {
  provide: REDIS_CLIENT,
  inject: [] as never[],
  useFactory: (config: ConfigService): Redis | null => {
    const logger = new Logger("Redis");
    const client = createRedis(config.get<string>("REDIS_URL") ?? "", "shared", logger);
    if (client) logger.log("shared Redis connection established");
    else logger.log("REDIS_URL not set — Redis-backed features disabled");
    return client;
  },
};
