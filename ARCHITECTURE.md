# CogniBazaar — Architecture Overview

This document summarizes the monorepo structure, runtime topology, domain modules, and key cross-cutting systems as implemented in this repository.

---

## Monorepo Layout

```text
CogniBazaar/
├── apps/
│   ├── web/              Next.js 15 App Router storefront + seller portal (59 pages)
│   ├── admin/            Vite 6 + React 19 admin control plane (33 pages)
│   └── api/              NestJS 10 + Prisma 5 modular monolith (42 domain modules + AppModule)
├── packages/
│   ├── brand/            Logo SVGs, React Logo component, brand color tokens
│   ├── config/           Shared Tailwind preset & base TypeScript configuration
│   ├── db/               Prisma CLI script delegation (generate, migrate, seed)
│   ├── types/            Shared TypeScript types & Zod contracts
│   └── ui/               Shared UI components, formatters, event & policy utilities
├── desktop/
│   ├── mac/              Tauri v2 macOS client (Rust core + OS WebView)
│   └── windows/          Tauri v2 Windows client (Rust core + OS WebView)
├── mobile/
│   ├── android/          Expo 52 / React Native 0.76.5 Android client
│   └── ios/              Expo 52 / React Native 0.76.5 iOS client
├── deploy/k8s/           Hardened reference Kubernetes manifests
├── e2e/                  Playwright cross-app E2E test suite
├── assets/showcase/      12 visual showcase images for SHOWCASE.md
└── .github/              CI workflow, Dependabot, PR & issue templates
```

---

## High-Level Topology

```mermaid
flowchart LR
  subgraph Clients
    WEB["apps/web\nNext.js 15 :3000"]
    ADM["apps/admin\nVite + React 19 :4200"]
    DSK["desktop/\nTauri v2"]
    MOB["mobile/\nExpo / RN"]
  end

  subgraph Backend["apps/api (NestJS 10 :4000)"]
    GW["REST /api + Swagger\nWebSocket (Socket.IO)\nPrometheus /metrics"]
    MOD["42 Feature & Infra Modules\nGuards · Pipes · Interceptors"]
  end

  subgraph Storage["Data & Backing Services"]
    PG[("PostgreSQL 16\n+ pgvector\n(61 Prisma models)")]
    RD[("Redis 7\nCache · Rate limits\nSocket.IO pub/sub")]
    S3[("MinIO / S3 / R2\nUploads & PDFs")]
    OPT[("Optional:\nMeilisearch · ClickHouse")]
  end

  WEB & ADM --> GW
  DSK & MOB -->|"GET /api/releases/latest/:platform"| GW
  GW --> MOD
  MOD <--> PG
  MOD <--> RD
  MOD <--> S3
  MOD -.-> OPT
```

---

## Backend Module Map (`apps/api/src`)

`apps/api` contains **43 `*.module.ts` files** (`AppModule` + **42** feature and infrastructure modules).

| Domain | Modules | Responsibility |
|---|---|---|
| **Commerce Core** | `CatalogModule`, `OrdersModule`, `PaymentsModule`, `GatewayModule`, `InvoicesModule`, `ReturnsModule`, `SellersModule`, `AddressesModule`, `SalesModule` | Catalog, pricing history, carts/orders, Razorpay & dev sandbox payment gateways, GST invoices, returns/replacements, seller onboarding/KYC, addresses |
| **Auth, Identity & Security** | `AuthModule`, `SecurityModule`, `RbacModule`, `AuditModule`, `ThreatModule`, `RateLimitModule` | Argon2id auth, JWT access + `cb_refresh` cookie, TOTP 2FA, Google/Apple/Microsoft OAuth, email OTP, fine-grained staff permissions, immutable audit events, threat detection, Redis-backed throttling |
| **AI & Search** | `AiModule`, `EmbeddingModule`, `AiopsModule`, `AiosModule` | NVIDIA NIM OpenAI-compatible LLM integration (with local fallbacks), `pgvector` semantic search embeddings (with hashing fallback), AIOps metrics/bug triage, AI OS orchestration |
| **Growth & Content** | `CmsModule`, `CampaignsModule`, `CouponsModule`, `DiscountsModule`, `GamificationModule`, `SocialModule`, `SubscriptionsModule` | Homepage ads/banners, feature flags, A/B campaigns, coupons & discount rules, loyalty/XP mechanics, follows/social features, seller subscription plans |
| **Communications & Jobs** | `NotificationsModule`, `AlertsModule`, `SupportModule`, `RealtimeModule`, `SchedulerModule` | Multi-channel delivery (Resend/Twilio/FCM with dev log fallback), price-drop alerts, support complaints/SLA tracking, WebSocket fan-out, scheduled tasks |
| **Platform & Infrastructure** | `PrismaModule`, `CacheModule`, `StorageModule`, `UploadsModule`, `DocumentsModule`, `AnalyticsModule`, `ExecutiveModule`, `DbadminModule`, `ReleasesModule`, `SettingsModule`, `HealthModule` | Database access, Redis cache, S3/MinIO storage, file uploads, PDF generation & HMAC signing, analytics aggregation, executive dashboard, DB browser/admin, client release channels, company identity registry, health probes |

---

## Key Architectural Patterns

### 1. Authentication & Session Flow
- **Access Token:** Stateless Bearer JWT (`JWT_ACCESS_SECRET`, default TTL `900s`) sent via `Authorization: Bearer <token>`.
- **Refresh Token:** Stored in an `httpOnly`, `SameSite=Lax`, `path=/api/auth` cookie (`cb_refresh`, `secure` in production) — inaccessible to browser JavaScript and scoped only to `/api/auth`.
- **Passwords:** Hashed with **Argon2id** (`@node-rs/argon2`); legacy bcrypt hashes remain verifiable and are flagged by `needsRehash()` for transparent upgrade on login.
- **Authorization:** Role-level checks (`RolesGuard`) read `req.user.role` from the verified JWT; granular admin/staff routes layer `PermissionsGuard` (`RbacModule`) **after** `JwtAuthGuard`.

### 2. Realtime Admin Cache Invalidation
- Global `EntityChangeInterceptor` emits mutation events over Socket.IO whenever mutating API calls succeed.
- When `REDIS_URL` is configured, `RedisIoAdapter` fans events across multiple API instances via Redis pub/sub.
- `apps/admin` listens via `use-entity-sync.ts` to keep dashboards and tables synchronized live.

### 3. Unified Company Identity Registry
- Legal entity details, GSTIN/CIN/PAN, banking fields, officers (Grievance/Nodal/DPO), branding, and invoice declarations live in `AppSetting` rows (`apps/api/src/settings/company.config.ts`) rather than hardcoded constants.
- Updates trigger `POST /api/revalidate` (authenticated by `REVALIDATE_SECRET`) so `apps/web` purges its cached company profile immediately, falling back to a 60s revalidate window if unset.

### 4. Tamper-Evident Document Signing
- `DocumentsModule` generates invoices, packing slips, AWB/shipping/return labels, refund notes, and warranty certificates with `pdfkit`, QR codes (`qrcode`), and barcodes (`bwip-js`).
- Each document carries a public SHA-256 `CBV-*` verification key (scannable at `/verify/<hash>`) and an HMAC-SHA256 signature computed with `DOC_SIGNING_SECRET` and verified via `crypto.timingSafeEqual`.

### 5. Multi-Platform Release Delivery
- `ReleasesModule` serves per-platform version metadata (`windows`, `mac`, `android`, `ios`) with `stable`/`beta` channels, staged `rolloutPct`, and `mandatory` flags.
- Both Tauri desktop updaters and Expo mobile apps poll `GET /api/releases/latest/:platform`.

### 6. Observability & Fail-Closed Production Guards
- Prometheus metrics (`GET /metrics`) expose Node.js and custom gauges; production fails closed without `METRICS_TOKEN` (`timingSafeEqual`).
- `validateEnv()` refuses to start when `NODE_ENV=production` if secrets are missing/placeholder/short, `CORS_ORIGIN` contains `*`, `METRICS_TOKEN` is missing, or `PAYMENTS_PROVIDER` is not `razorpay`.

### 7. Localization (`apps/web`)
- Powered by `next-intl` with 6 locale message catalogs under `apps/web/messages/`: English (`en`), Hindi (`hi`), Bengali (`bn`), Marathi (`mr`), Tamil (`ta`), and Telugu (`te`).

---

## Further Reading

- [README.md](README.md) — Project overview & quick links
- [SETUP.md](SETUP.md) — Step-by-step local & production setup guide
- [SHOWCASE.md](SHOWCASE.md) — Visual walkthrough of 12 platform interfaces
- [SECURITY.md](SECURITY.md) — Verified security controls & deployment checklist
- [CONTRIBUTING.md](CONTRIBUTING.md) — Branching, checks, and PR guidelines
