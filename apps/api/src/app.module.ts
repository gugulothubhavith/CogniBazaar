import { resolve } from "node:path";
import { Module } from "@nestjs/common";
import { ConfigModule, ConfigService } from "@nestjs/config";
import { APP_GUARD, APP_INTERCEPTOR } from "@nestjs/core";
import { JwtModule } from "@nestjs/jwt";
import { ThrottlerGuard, ThrottlerModule } from "@nestjs/throttler";
import { AddressesModule } from "./addresses/addresses.module";
import { AiModule } from "./ai/ai.module";
import { AiopsModule } from "./aiops/aiops.module";
import { AiosModule } from "./aios/aios.module";
import { AnalyticsModule } from "./analytics/analytics.module";
import { AlertsModule } from "./alerts/alerts.module";
import { AuditModule } from "./audit/audit.module";
import { AuthModule } from "./auth/auth.module";
import { CacheModule } from "./cache/cache.module";
import { CampaignsModule } from "./campaigns/campaigns.module";
import { CatalogModule } from "./catalog/catalog.module";
import { CmsModule } from "./cms/cms.module";
import { RateLimitModule } from "./common/guards/rate-limit.module";
import { RedisThrottlerStorage } from "./common/guards/redis-throttler.storage";
import { validateEnv } from "./config/env.validation";
import { CouponsModule } from "./coupons/coupons.module";
import { DbadminModule } from "./dbadmin/dbadmin.module";
import { DiscountsModule } from "./discounts/discounts.module";
import { DocumentsModule } from "./documents/documents.module";
import { EmbeddingModule } from "./embedding/embedding.module";
import { ExecutiveModule } from "./executive/executive.module";
import { GamificationModule } from "./gamification/gamification.module";
import { HealthModule } from "./health/health.module";
import { InvoicesModule } from "./invoices/invoices.module";
import { NotificationsModule } from "./notifications/notifications.module";
import { OrdersModule } from "./orders/orders.module";
import { PaymentsModule } from "./payments/payments.module";
import { PrismaModule } from "./prisma/prisma.module";
import { EntityChangeInterceptor } from "./realtime/entity-change.interceptor";
import { RealtimeModule } from "./realtime/realtime.module";
import { ReturnsModule } from "./returns/returns.module";
import { ReleasesModule } from "./releases/releases.module";
import { SalesModule } from "./sales/sales.module";
import { SchedulerModule } from "./scheduler/scheduler.module";
import { SellersModule } from "./sellers/sellers.module";
import { RbacModule } from "./rbac/rbac.module";
import { SettingsModule } from "./settings/settings.module";
import { SocialModule } from "./social/social.module";
import { StorageModule } from "./storage/storage.module";
import { SubscriptionsModule } from "./subscriptions/subscriptions.module";
import { SupportModule } from "./support/support.module";
import { ThreatModule } from "./threat/threat.module";
import { UploadsModule } from "./uploads/uploads.module";

@Module({
  imports: [
    // Configuration is single-sourced from the repository-root `.env` (see
    // /.env.example). `apps/api/.env` is still read as a lower-priority fallback
    // so existing local checkouts keep working while they migrate; the first
    // file that defines a key wins.
    ConfigModule.forRoot({
      isGlobal: true,
      validate: validateEnv,
      envFilePath: [
        resolve(__dirname, "../../../.env"),
        resolve(process.cwd(), "../../.env"),
        resolve(process.cwd(), ".env"),
      ],
    }),
    JwtModule.registerAsync({
      global: true,
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.get<string>("JWT_ACCESS_SECRET"),
      }),
    }),
    // Global rate limiting (bot/brute-force protection); per-route overrides via
    // @Throttle. Counters live in Redis when REDIS_URL is set, so the published
    // limits hold across every API instance rather than being multiplied by the
    // instance count and reset on each deploy.
    ThrottlerModule.forRootAsync({
      imports: [RateLimitModule],
      inject: [RedisThrottlerStorage],
      useFactory: (storage: RedisThrottlerStorage) => ({
        throttlers: [{ ttl: 60000, limit: 120 }],
        storage,
      }),
    }),
    PrismaModule,
    AuditModule,
    EmbeddingModule,
    CacheModule,
    StorageModule,
    RealtimeModule,
    ReturnsModule,
    SettingsModule,
    AuthModule,
    RbacModule,
    AnalyticsModule,
    AddressesModule,
    CatalogModule,
    OrdersModule,
    CmsModule,
    CouponsModule,
    NotificationsModule,
    AlertsModule,
    ReleasesModule,
    SupportModule,
    AiModule,
    HealthModule,
    // ── V2.0 advanced commerce ecosystem ──
    CampaignsModule,
    SalesModule,
    DiscountsModule,
    InvoicesModule,
    SellersModule,
    SubscriptionsModule,
    PaymentsModule,
    SchedulerModule,
    DbadminModule,
    AiosModule,
    ExecutiveModule,
    UploadsModule,
    // ── Ultra ecosystem: social + gamification ──
    SocialModule,
    GamificationModule,
    // ── Enterprise: documents/AWB · AIOPS · threat response · observability ──
    DocumentsModule,
    ThreatModule,
    AiopsModule,
  ],
  // PermissionsGuard is deliberately NOT registered here. Nest runs global
  // guards before controller/route guards, so as an APP_GUARD it would execute
  // before JwtAuthGuard had populated `req.user` and reject every permissioned
  // route as unauthenticated. It is listed per-controller instead, after
  // JwtAuthGuard, where the user is already resolved.
  providers: [
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    // Announces every successful mutation on the admin socket so open admin
    // sessions invalidate their caches instead of showing what was true at page
    // load. Global on purpose: per-service calls get forgotten by the next module
    // added, which is the bug this fixes. Unlike a guard, interceptor ordering is
    // not a problem here — it only reads the request method and path.
    { provide: APP_INTERCEPTOR, useClass: EntityChangeInterceptor },
  ],
})
export class AppModule {}
