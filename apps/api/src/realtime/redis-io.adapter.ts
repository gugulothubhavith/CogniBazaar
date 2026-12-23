import { Logger } from "@nestjs/common";
import type { INestApplicationContext } from "@nestjs/common";
import { IoAdapter } from "@nestjs/platform-socket.io";
import { createAdapter } from "@socket.io/redis-adapter";
import type { ServerOptions, Server as SocketServer } from "socket.io";
import { REDIS_PUBSUB_OPTIONS, createRedis, waitForReady } from "../cache/redis.provider";

/**
 * Socket.IO adapter backed by Redis pub/sub.
 *
 * Without it, a socket event only reaches clients connected to the *same* API
 * process. Behind two instances, an administrator saving company details on
 * instance A would never refresh a storefront tab held open against instance B,
 * and an order update would reach roughly half the intended recipients. The
 * bugs this causes are load-balancer-dependent and miserable to reproduce.
 *
 * Requires two dedicated connections: once a Redis connection enters subscriber
 * mode it can no longer issue ordinary commands, so these are never shared with
 * the cache or the rate limiter.
 *
 * Degrades to the stock in-memory adapter when `REDIS_URL` is unset — correct
 * for single-instance development.
 */
export class RedisIoAdapter extends IoAdapter {
  private readonly logger = new Logger("RedisIoAdapter");
  private adapterConstructor: ReturnType<typeof createAdapter> | null = null;

  constructor(app: INestApplicationContext) {
    super(app);
  }

  /** Establish the pub/sub pair. Safe to call when Redis is absent. */
  async connect(redisUrl: string): Promise<void> {
    const pubClient = createRedis(redisUrl, "socket-pub", this.logger, REDIS_PUBSUB_OPTIONS);
    if (!pubClient) {
      this.logger.log("REDIS_URL not set — realtime events stay within this instance");
      return;
    }
    const subClient = pubClient.duplicate();
    subClient.on("error", (e) => this.logger.warn(`Redis socket-sub error: ${e.message}`));

    // Wait for both to finish connecting. A newly constructed client is not yet
    // writable, so issuing a command here would fail even against a healthy Redis.
    const [pubReady, subReady] = await Promise.all([
      waitForReady(pubClient),
      waitForReady(subClient),
    ]);
    if (!pubReady || !subReady) {
      // Never take the API down because the socket fan-out is unavailable;
      // realtime simply stays local until Redis returns.
      this.logger.warn("Redis not ready — realtime events stay within this instance");
      pubClient.disconnect();
      subClient.disconnect();
      return;
    }

    this.adapterConstructor = createAdapter(pubClient, subClient);
    this.logger.log("realtime events fan out across instances via Redis");
  }

  createIOServer(port: number, options?: ServerOptions): SocketServer {
    const server = super.createIOServer(port, options) as SocketServer;
    if (this.adapterConstructor) server.adapter(this.adapterConstructor);
    return server;
  }
}
