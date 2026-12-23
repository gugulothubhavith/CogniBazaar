import { Controller, Get } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { SkipThrottle } from "@nestjs/throttler";
import { PrismaService } from "../prisma/prisma.service";

@ApiTags("health")
@Controller("health")
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Readiness: can this instance actually serve traffic?
   *
   * Touches the database on purpose — an API that cannot reach Postgres is not
   * ready, however alive its process is.
   */
  @Get()
  @ApiOperation({ summary: "Readiness — process and database" })
  async check() {
    const [products, sellers, users] = await Promise.all([
      this.prisma.product.count(),
      this.prisma.seller.count(),
      this.prisma.user.count(),
    ]);
    return {
      status: "ok",
      service: "cognibazaar-api",
      time: new Date().toISOString(),
      db: { products, sellers, users },
    };
  }

  /**
   * Liveness: is the process up?
   *
   * Deliberately does no I/O. Two callers hammer this and neither should cost a
   * database round-trip:
   *
   *  - the container HEALTHCHECK, every 30s per instance. Wiring that to the
   *    readiness probe would let a slow query get a healthy process killed and
   *    restarted, turning database pressure into an outage.
   *  - the storefront connectivity gate, once per client every few seconds.
   *    Three COUNT(*) queries per browser tab is a self-inflicted load test.
   */
  // Exempt from the global 120-req/min throttle. A rate-limited health probe
  // reports a healthy service as down, and Docker restarts it — the throttle
  // would cause the outage it is meant to prevent.
  @SkipThrottle()
  @Get("live")
  @ApiOperation({ summary: "Liveness — process only, no database access" })
  live() {
    return { status: "ok", time: new Date().toISOString() };
  }
}
