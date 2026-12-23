<div align="center">
  <img src="assets/showcase/01-storefront-hero.jpg" alt="CogniBazaar — The Intelligent B2B2C Marketplace" width="100%" />

  <br />

  # CogniBazaar

  ### The Intelligent B2B2C Marketplace

  *Storefront · Seller Portal · Admin Control Plane · Modular NestJS API · Desktop (Tauri) · Mobile (Expo)*

  [![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg?style=for-the-badge)](LICENSE)
  [![Node.js](https://img.shields.io/badge/Node.js-%3E%3D20-339933?style=for-the-badge&logo=node.js&logoColor=white)](https://nodejs.org)
  [![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
  [![Next.js](https://img.shields.io/badge/Next.js-15-000000?style=for-the-badge&logo=next.js)](https://nextjs.org/)
  [![NestJS](https://img.shields.io/badge/NestJS-10-E0234E?style=for-the-badge&logo=nestjs)](https://nestjs.com/)
  [![Prisma](https://img.shields.io/badge/Prisma-5-2D3748?style=for-the-badge&logo=prisma)](https://www.prisma.io/)
  [![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16%20%2B%20pgvector-4169E1?style=for-the-badge&logo=postgresql&logoColor=white)](https://www.postgresql.org/)
  [![React](https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev/)

  <br />

  <p>
    <a href="SETUP.md">Setup Guide</a>&nbsp;&nbsp;·&nbsp;&nbsp;
    <a href="ARCHITECTURE.md">Architecture</a>&nbsp;&nbsp;·&nbsp;&nbsp;
    <a href="#-api-modules">API Modules</a>&nbsp;&nbsp;·&nbsp;&nbsp;
    <a href="SHOWCASE.md">Visual Showcase</a>&nbsp;&nbsp;·&nbsp;&nbsp;
    <a href="SECURITY.md">Security Policy</a>&nbsp;&nbsp;·&nbsp;&nbsp;
    <a href="CONTRIBUTING.md">Contributing</a>&nbsp;&nbsp;·&nbsp;&nbsp;
    <a href="CHANGELOG.md">Changelog</a>
  </p>
</div>

---

## Overview

**CogniBazaar** is a full-stack B2B2C marketplace monorepo connecting wholesale/retail sellers, consumers, and platform operators across **web, desktop, and mobile** — backed by a single modular NestJS API and a unified PostgreSQL database.

### At a Glance

| Layer | Technology | Scale in Repo |
|---|---|---|
| **Storefront + Seller Portal** (`apps/web`) | Next.js 15 (App Router, Turbopack), React 19, Tailwind CSS, Zustand, TanStack Query, next-intl (6 locales), Three.js / R3F, Framer Motion, GSAP, Lenis | **59** pages (`app/**/page.tsx`) |
| **Admin Control Plane** (`apps/admin`) | Vite 6, React 19, React Router 7, TanStack Query, Recharts, Socket.IO | **33** pages (`src/pages/*.tsx`) |
| **Core API** (`apps/api`) | NestJS 10, Prisma 5, PostgreSQL 16 + pgvector, Redis, Socket.IO, Swagger, Prometheus | **42** feature/infra modules (`43` `*.module.ts` incl. `AppModule`) |
| **Database Schema** (`apps/api/prisma`) | Single unified PostgreSQL Prisma schema + versioned SQL migrations | **61** Prisma models |
| **Desktop Clients** (`desktop/`) | Tauri v2 (Rust + system WebView) | Windows + macOS targets |
| **Mobile Apps** (`mobile/`) | Expo 52 / React Native 0.76.5, React 19 | Android + iOS targets |
| **Automated Tests** | Jest + Supertest (API), Vitest + Testing Library (Web/Admin), Playwright (E2E) | **36** test/spec files |

---

## Quick Start

### Prerequisites

- **Node.js >= 20** and **npm >= 10** (see [`.nvmrc`](.nvmrc))
- **Docker Desktop / Docker Engine** (for PostgreSQL + pgvector, Redis, and MinIO)
- Optional: **Rust (`rustup`)** for Tauri desktop builds; **Expo CLI** for mobile apps

### 1. Install & Configure Environment

```bash
git clone https://github.com/gugulothubhavith/CogniBazaar.git
cd CogniBazaar

# Copy the root environment template and fill in local secrets
cp .env.example .env

# Install all workspace dependencies
npm install
```

Generate strong local secrets for `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, and `DOC_SIGNING_SECRET`:

```bash
openssl rand -base64 48
```

> Configuration is single-sourced from the repository-root [`.env.example`](.env.example). Optional integrations (NVIDIA NIM AI, Razorpay, Google/Apple/Microsoft OAuth, Resend, Twilio, FCM, Meilisearch, ClickHouse) degrade gracefully or stay disabled when left blank in development.

### 2. Start Data Services (Docker Compose)

```bash
# Starts PostgreSQL 16 (pgvector), Redis 7, and MinIO
npm run docker:data

# Optional profiles
docker compose --profile search up -d      # Meilisearch (:7700)
docker compose --profile analytics up -d   # ClickHouse (:8123)
```

### 3. Push Schema, Run Migrations & Seed

```bash
# Generate Prisma client & apply schema migrations
npm run generate --workspace @cognibazaar/db
npm run migrate:deploy --workspace @cognibazaar/db

# Seed demo catalog, categories, banners, coupons, flags & local dev accounts
npm run db:seed
```

### 4. Run the Applications

Run each app in its own terminal from the repository root:

```bash
npm run dev:api     # NestJS API          → http://localhost:4000/api  (Swagger: /api/docs)
npm run dev         # Next.js storefront  → http://localhost:3000
npm run dev:admin   # Vite admin portal   → http://localhost:4200
```

> On Windows, [`cognibazaar.bat`](cognibazaar.bat) provides an interactive menu to manage services and dev servers. For full environment configuration, desktop/mobile setup, production checklist, and troubleshooting, see **[SETUP.md](SETUP.md)**.

### Local Development Demo Accounts

When `SEED_ADMIN_PASSWORD` is not set in `.env`, `npm run db:seed` creates local evaluation accounts (`admin@cognibazaar.dev` / `customer@cognibazaar.dev` / `seller@cognibazaar.dev` — see [`apps/api/prisma/seed.ts`](apps/api/prisma/seed.ts)). **Never** run default seed credentials in production; override `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` before seeding any shared environment.

---

## Platform Architecture

```text
CogniBazaar/
├── apps/
│   ├── web/              Next.js 15 storefront + seller portal (59 pages)       :3000
│   ├── admin/            Vite 6 + React 19 admin control plane (33 pages)       :4200
│   └── api/              NestJS 10 + Prisma 5 REST/WS API (42 domain modules)   :4000
├── packages/
│   ├── brand/            Brand tokens, logo SVG assets, Logo component
│   ├── config/           Shared Tailwind preset + base tsconfig
│   ├── db/               Prisma generate/migrate/seed script delegation
│   ├── types/            Shared TypeScript + Zod API contracts
│   └── ui/               Shared UI utilities and components
├── desktop/
│   ├── mac/              Tauri v2 macOS client (Rust + WebView)
│   └── windows/          Tauri v2 Windows client (Rust + WebView)
├── mobile/
│   ├── android/          Expo / React Native Android app
│   └── ios/              Expo / React Native iOS app
├── deploy/
│   └── k8s/              Hardened reference Kubernetes manifests
├── e2e/                  Playwright cross-app end-to-end test suite
├── assets/showcase/      12 visual showcase captures referenced in SHOWCASE.md
├── .github/              CI workflow & Dependabot configuration
├── docker-compose.yml    Local stateful data services
└── biome.json            Shared linter & formatter configuration
```

### System Topology

```mermaid
flowchart TD
  subgraph clients["Client Layer"]
    W["apps/web\nNext.js 15 · :3000"]
    A["apps/admin\nVite + React 19 · :4200"]
    D["desktop/\nTauri v2 · Rust"]
    M["mobile/\nExpo · React Native"]
  end

  subgraph api["NestJS Core API · :4000"]
    AUTH["Auth · RBAC · Security · OAuth · 2FA"]
    CAT["Catalog · Orders · Payments · Returns"]
    AI["AI · Embeddings · AIOps · AIOS"]
    RT["Realtime WS · Notifications · Alerts"]
    ADV["Gamification · Social · Campaigns · CMS"]
    OPS["Threat · Audit · Docs/PDF · Health"]
  end

  subgraph data["Data & Infra Layer"]
    PG[("PostgreSQL 16\n+ pgvector")]
    RD[("Redis 7\nCache · Throttler · IO Adapter")]
    MN[("MinIO / S3\nUploads & PDFs")]
    MS[("Meilisearch\nOptional profile")]
    CH[("ClickHouse\nOptional profile")]
  end

  W & A --> AUTH
  D & M -->|"GET /api/releases/latest/:platform"| AUTH
  AUTH & CAT & AI & RT & ADV & OPS <--> PG
  AUTH & CAT & AI & RT <--> RD
  CAT & OPS <--> MN
  AI -.->|"Optional"| MS
  OPS -.->|"Optional"| CH
```

---

## API Modules

`apps/api` is a modular NestJS monolith containing **42 feature/infrastructure modules** (plus the root `AppModule` — 43 `*.module.ts` files total).

| Domain | Modules |
|---|---|
| **Core Commerce** | `CatalogModule`, `OrdersModule`, `PaymentsModule`, `GatewayModule`, `InvoicesModule`, `ReturnsModule`, `SellersModule`, `AddressesModule`, `SalesModule` |
| **Auth & Security** | `AuthModule`, `SecurityModule`, `RbacModule`, `AuditModule`, `ThreatModule`, `RateLimitModule` |
| **AI & Search** | `AiModule`, `EmbeddingModule`, `AiopsModule`, `AiosModule` |
| **Engagement & Growth** | `CmsModule`, `CampaignsModule`, `CouponsModule`, `DiscountsModule`, `GamificationModule`, `SocialModule`, `SubscriptionsModule` |
| **Messaging & Realtime** | `NotificationsModule`, `AlertsModule`, `SupportModule`, `RealtimeModule`, `SchedulerModule` |
| **Platform & Infra** | `PrismaModule`, `CacheModule`, `StorageModule`, `UploadsModule`, `DocumentsModule`, `AnalyticsModule`, `ExecutiveModule`, `DbadminModule`, `ReleasesModule`, `SettingsModule`, `HealthModule` |

### AI & Semantic Search

- **`AiModule` / `LlmService`** — Integrates with any OpenAI-compatible NVIDIA NIM endpoint when `NVIDIA_API_KEY` is configured (`NVIDIA_BASE_URL`, `NVIDIA_MODEL`), with deterministic local heuristic fallbacks when unset.
- **`EmbeddingModule`** — Supports vector embeddings via `NVIDIA_EMBED_MODEL` stored in PostgreSQL (`pgvector`), with a local hashing fallback so semantic search works out of the box without external keys.
- **`AiopsModule` / `AiosModule`** — System metrics, Prometheus gauges (`/metrics`), automated health signals, bug reporting, and AI orchestration endpoints.

---

## Scripts & Quality Checks

| Command | Description |
|---|---|
| `npm run lint` | Run Biome lint & format checks across the monorepo |
| `npm run lint:fix` | Auto-fix lint/format issues with Biome |
| `npm run typecheck` | Run TypeScript type checks across all workspaces |
| `npm test` | Run unit tests across all workspaces (Jest + Vitest) |
| `npm run build` | Build all workspaces (`web`, `admin`, `api`) |
| `npm run test:e2e` | Run Playwright E2E tests (`e2e/playwright.config.ts`) |
| `npm run lighthouse` | Run Lighthouse CI assertions (`lighthouserc.json`) |
| `npm run docker:data` | Start PostgreSQL (pgvector), Redis, and MinIO |
| `npm run docker:down` | Stop all Docker Compose services |
| `npm run docker:logs` | Stream Docker Compose service logs |

---

## Deployment & Operations

- **Docker Compose** ([`docker-compose.yml`](docker-compose.yml)) runs the stateful data services locally with `no-new-privileges`, resource limits, and health checks.
- **Kubernetes** ([`deploy/k8s/cognibazaar.yaml`](deploy/k8s/cognibazaar.yaml)) provides hardened reference manifests (`restricted` Pod Security namespace, default-deny NetworkPolicies, PDBs, HPAs, TLS Ingress, and placeholder `Secret` template). Replace all `CHANGE_ME` values via Sealed Secrets / External Secrets Operator before deploying.
- **Desktop & Mobile Releases** — See [`desktop/README.md`](desktop/README.md), [`desktop/RELEASE.md`](desktop/RELEASE.md), and [`mobile/README.md`](mobile/README.md).

---

See **[ARCHITECTURE.md](ARCHITECTURE.md)** for the full design overview (authentication flow, realtime invalidation, document signing, company registry, and localization).

## Visual Showcase

Walk through 12 core storefront, seller, admin, and mobile screens with architectural deep-dives:

**[View SHOWCASE.md →](SHOWCASE.md)**

---

## Security

Argon2id password hashing (with transparent legacy bcrypt rehash), TOTP MFA (`otplib`), scoped `httpOnly` refresh cookies (`cb_refresh`), Google/Apple/Microsoft OAuth, fine-grained RBAC, Redis-backed global rate limiting, Helmet with explicit CSP, fail-closed environment validation, raw-body webhook HMAC verification, and real-time threat heuristics.

**[Read SECURITY.md →](SECURITY.md)**

---

## Contributing & Community

Contributions are welcome — see [CONTRIBUTING.md](CONTRIBUTING.md) and our [Code of Conduct](CODE_OF_CONDUCT.md).

---

## License

CogniBazaar is released under the **MIT License**. See [LICENSE](LICENSE) for the full text.

---

<div align="center">
  <sub>Created by <a href="https://github.com/gugulothubhavith"><b>Gugulothu Bhavith</b></a></sub>
</div>
