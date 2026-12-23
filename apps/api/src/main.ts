import { timingSafeEqual } from "node:crypto";
import { join } from "node:path";
import { ValidationPipe } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";
import type { Request, Response } from "express";
import helmet from "helmet";
import { MetricsService } from "./aiops/metrics.service";
import { AppModule } from "./app.module";
import { JsonLogger } from "./common/json-logger";
import { RedisIoAdapter } from "./realtime/redis-io.adapter";

// Ensure .env is loaded before Prisma/Config read it (works for `node dist/main.js` too).
try {
  (process as { loadEnvFile?: (path?: string) => void }).loadEnvFile?.();
} catch {
  /* env already present */
}

async function bootstrap() {
  // rawBody: true preserves the unparsed request body (req.rawBody) so the
  // Razorpay webhook can verify its HMAC signature over the exact bytes sent.
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    rawBody: true,
    // Structured JSON logs in production (captured by `docker logs`); pretty logs in dev.
    logger: process.env.NODE_ENV === "production" ? new JsonLogger() : undefined,
  });

  // Security headers. CSP is explicit (default-src 'self') but allows the inline
  // bootstrap Swagger UI needs at /api/docs; resource policy is cross-origin so
  // the storefront/admin on other origins can read the JSON API.
  app.use(
    helmet({
      contentSecurityPolicy: {
        useDefaults: true,
        directives: {
          "script-src": ["'self'", "'unsafe-inline'"],
          "style-src": ["'self'", "'unsafe-inline'", "https:"],
          "img-src": ["'self'", "data:", "https:"],
          "connect-src": ["'self'"],
          "frame-ancestors": ["'none'"],
          "object-src": ["'none'"],
          // Force HTTPS upgrades in production; leave off in local dev (http).
          upgradeInsecureRequests: process.env.NODE_ENV === "production" ? [] : null,
        },
      },
      crossOriginResourcePolicy: { policy: "cross-origin" },
      crossOriginEmbedderPolicy: false,
    }),
  );
  // ── CSRF posture ──
  // Access tokens are sent as stateless Bearer JWTs in the `Authorization`
  // header. The only cookie set by the API is the refresh-token cookie
  // (`cb_refresh` in `auth/refresh-cookie.ts`), scoped strictly to
  // `httpOnly`, `SameSite=Lax`, and `path=/api/auth` (with `secure` in prod)
  // so it is only ever attached to the refresh endpoint and never leaked to JS
  // or cross-site requests. CORS is restricted to an explicit origin allow-list.
  // If browser-wide cookie sessions are ever added, enforce CSRF tokens too.
  app.enableCors({
    origin: (process.env.CORS_ORIGIN ?? "http://localhost:3000").split(","),
    credentials: true,
  });
  // Trust the reverse proxy so req.ip / X-Forwarded-For can't be spoofed by clients
  // (the threat engine and rate limiter rely on the real client IP).
  app.set("trust proxy", 1);
  // Drain in-flight work on SIGTERM/SIGINT (rolling deploys, HPA scale-down).
  app.enableShutdownHooks();
  app.setGlobalPrefix("api");
  // Serve uploaded files (see UploadsModule) as static assets. POST /api/uploads
  // is handled by the controller; GET /api/uploads/<filename> is served from disk
  // here, so both the storefront and the /api-proxied admin can reach them.
  app.useStaticAssets(join(process.cwd(), "uploads"), { prefix: "/api/uploads" });
  app.useGlobalPipes(
    new ValidationPipe({ whitelist: true, transform: true, forbidNonWhitelisted: true }),
  );

  // Swagger exposes the full API surface — keep it out of production.
  if (process.env.NODE_ENV !== "production") {
    const config = new DocumentBuilder()
      .setTitle("CogniBazaar API")
      .setDescription("Backend for the CogniBazaar B2B2C marketplace.")
      .setVersion("0.1.0")
      .addBearerAuth()
      .build();
    SwaggerModule.setup("api/docs", app, SwaggerModule.createDocument(app, config));
  }

  // Prometheus scrape endpoint (raw express, outside the /api prefix). Exposes
  // default Node metrics + CogniBazaar gauges (agent health, threat level,
  // blocked IPs, orders, emergency mode). A real Prometheus/Grafana can scrape
  // GET /metrics; the in-app SOC dashboard reads the same data over the API.
  const metrics = app.get(MetricsService);
  const httpServer = app.getHttpAdapter().getInstance();
  httpServer.get("/metrics", async (req: Request, res: Response) => {
    // Protect the scrape endpoint: in production a METRICS_TOKEN bearer is required;
    // when a token is set it is always enforced. Prevents public ops-data leakage.
    //
    // An unset token must FAIL CLOSED. The previous form compared against
    // `Bearer ${token ?? ""}`, so with METRICS_TOKEN absent in production the
    // expected value collapsed to the literal "Bearer " — and anyone sending
    // exactly that header was let through. Env validation now also refuses to
    // boot without the token in production, but the endpoint no longer relies
    // on that to be safe. Comparison is timing-safe so the token cannot be
    // recovered byte-by-byte from response latency.
    const token = process.env.METRICS_TOKEN;
    if (token || process.env.NODE_ENV === "production") {
      const expected = Buffer.from(`Bearer ${token ?? ""}`);
      const provided = Buffer.from(req.headers.authorization ?? "");
      const ok =
        Boolean(token) &&
        provided.length === expected.length &&
        timingSafeEqual(provided, expected);
      if (!ok) {
        res.status(401).end();
        return;
      }
    }
    res.set("Content-Type", metrics.contentType);
    res.send(await metrics.render());
  });

  // Fan realtime events out across API instances via Redis pub/sub. Must be
  // installed before listen(), and is a no-op when REDIS_URL is unset.
  const ioAdapter = new RedisIoAdapter(app);
  await ioAdapter.connect(process.env.REDIS_URL ?? "");
  app.useWebSocketAdapter(ioAdapter);

  const port = Number(process.env.PORT ?? 4000);
  await app.listen(port);
  // eslint-disable-next-line no-console
  console.log(`🚀 CogniBazaar API on http://localhost:${port}/api  ·  docs: /api/docs`);
}

bootstrap();
