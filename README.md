<div align="center">
  <img src="assets/showcase/01-storefront-hero.jpg" alt="CogniBazaar — The Intelligent Marketplace" width="100%" />

  <br />

  # 🛍️ CogniBazaar

  ### The Intelligent B2B2C Marketplace

  *Aurora gradients · glassmorphism · bento grids · on-device AI · four platforms from one codebase*

  [![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg?style=for-the-badge)](LICENSE)
  [![Node.js](https://img.shields.io/badge/Node.js-%3E%3D20-339933?style=for-the-badge&logo=node.js&logoColor=white)](https://nodejs.org)
  [![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
  [![Next.js](https://img.shields.io/badge/Next.js-15-000000?style=for-the-badge&logo=next.js)](https://nextjs.org/)
  [![NestJS](https://img.shields.io/badge/NestJS-10-E0234E?style=for-the-badge&logo=nestjs)](https://nestjs.com/)
  [![Prisma](https://img.shields.io/badge/Prisma-5-2D3748?style=for-the-badge&logo=prisma)](https://www.prisma.io/)
  [![React](https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev/)
  [![Tailwind CSS](https://img.shields.io/badge/Tailwind-3.4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)

  <br />

  <p>
    <a href="#-platform-architecture">Architecture</a>&nbsp;&nbsp;·&nbsp;&nbsp;
    <a href="#-the-api--42-nestjs-modules">API Modules</a>&nbsp;&nbsp;·&nbsp;&nbsp;
    <a href="#-on-device-ai-pipeline">AI Pipeline</a>&nbsp;&nbsp;·&nbsp;&nbsp;
    <a href="SHOWCASE.md">Visual Showcase</a>&nbsp;&nbsp;·&nbsp;&nbsp;
    <a href="SECURITY.md">Security Policy</a>
  </p>

  > This repository is a **public architectural showcase**. The proprietary source code — including AI training pipelines, Rust desktop clients, Kubernetes manifests, and the complete NestJS backend — resides in a private enterprise repository.
</div>

---

## 📖 What is CogniBazaar?

CogniBazaar is a full-stack, AI-native B2B2C marketplace ecosystem. It connects wholesale suppliers, retail vendors, and end consumers across **four platforms** — Web, Admin Portal, Desktop (macOS/Windows), and Mobile (iOS/Android) — powered by a single monorepo and a unified NestJS API.

The storefront features a premium **"$1M" design language**: aurora gradients, glassmorphism panels, grain/noise overlays, bento grids, kinetic typography (Sora + Inter), and a motion stack built on Framer Motion, GSAP, and Lenis smooth scroll. Every pixel is backed by an HSL CSS-variable token system shared across the entire workspace.

The AI layer is not a third-party wrapper — it is a **fully proprietary training pipeline** that fine-tunes three on-device models (Cogni-Chat, Cogni-Guard, Cogni-Embed) via QLoRA on custom marketplace datasets, all within a 4 GB memory budget.

---

## 🏗️ Platform Architecture

```
CogniBazaar/
├── apps/
│   ├── web/          Next.js 15 · React 19 · Tailwind — Customer storefront + seller portal       :3000
│   ├── admin/        Vite 6 · React 19 · Million.js · React Router 7 — Admin control plane         :4200
│   └── api/          NestJS 10 · Prisma 5 · 42 modules — Core REST API + Swagger                   :4000
├── packages/
│   ├── config/       Shared Tailwind preset (aurora tokens, radius scale, animations) + tsconfig
│   ├── brand/        Brand tokens (violet→magenta→cyan aurora ramp), logo SVGs, favicons
│   ├── ui/           Shared React components (cn, GradientText, GlassCard)
│   ├── types/        Shared TypeScript + Zod API contracts
│   └── db/           Prisma schema references + seed delegation
├── desktop/
│   ├── mac/          Tauri (Rust + WebView) — macOS native client
│   └── windows/      Tauri (Rust + WebView) — Windows native client
├── mobile/
│   ├── android/      Expo / React Native — Android app
│   └── ios/          Expo / React Native — iOS app
├── ai-training/      Three-model training kit — Cogni-Chat · Cogni-Guard · Cogni-Embed
├── deploy/k8s/       Kubernetes manifests (Deployments, Services, Ingress, HPA, PDB, NetworkPolicy)
├── e2e/              Playwright end-to-end test suites
└── docs/             10 internal documentation files (Architecture, Database, API, Security, etc.)
```

### System Topology

```mermaid
flowchart TD
  subgraph clients["Client Layer"]
    W["<b>apps/web</b><br/>Next.js 15 · :3000"]
    A["<b>apps/admin</b><br/>Vite + Million.js · :4200"]
    D["<b>desktop/</b><br/>Tauri · Rust"]
    M["<b>mobile/</b><br/>Expo · React Native"]
  end

  subgraph api["NestJS Core API · :4000 · 42 Modules"]
    AUTH["Auth · RBAC · JWT"]
    CAT["Catalog · Orders · Payments"]
    AI["AI · Embeddings · AIOps"]
    RT["Realtime WS · Notifications"]
    ADV["Gamification · Social · Campaigns"]
    SEC["Threat · Audit · Security"]
  end

  subgraph ai_layer["On-Device AI Pipeline"]
    CHAT["Cogni-Chat<br/>QLoRA · Qwen2.5-1.5B"]
    GUARD["Cogni-Guard<br/>DeBERTa-v3 · ONNX"]
    EMBED["Cogni-Embed<br/>BGE-small · GGUF"]
  end

  subgraph data["Persistence Layer"]
    PG[("PostgreSQL 16<br/>+ pgvector")]
    RD[("Redis 7<br/>Cache + BullMQ")]
    MN[("MinIO<br/>S3-compatible")]
    MS[("Meilisearch<br/>Search engine")]
    CH[("ClickHouse<br/>Analytics OLAP")]
  end

  W & A --> AUTH
  D & M -->|"GET /releases/latest"| AUTH
  AUTH & CAT & AI & RT & ADV & SEC <--> PG
  AUTH & CAT & AI & RT <--> RD
  CAT <--> MN
  AI <--> EMBED
  AI -.->|"guard layer"| GUARD
  AI -.->|"chat inference"| CHAT
```

---

## ⚙️ The API — 42 NestJS Modules

The backend is a **modular monolith** — one NestJS process wiring 42 domain modules via dependency injection. Every module has its own controller, service, DTOs (`class-validator`), and Prisma queries. Cross-cutting concerns (JWT auth, RBAC guards, rate limiting, audit logging) are applied globally.

### Core Commerce

| Module | Purpose |
|--------|---------|
| `AuthModule` | Register / login / refresh / me / user list · JWT access (15m) + refresh (7d) · bcrypt hashing · 3-role RBAC (`customer` · `seller` · `admin`) |
| `CatalogModule` | Categories · sellers · products · price history · filtered/sorted/paginated browse · slug-based lookup |
| `OrdersModule` | Create order from line items · list caller's orders · get single order · denormalized `OrderItem` for historical stability |
| `PaymentsModule` | Payment gateway integration · tokenized PAN handling · transaction lifecycle |
| `InvoicesModule` | GST-compliant invoice generation · AWB tracking · PDF document pipeline |
| `ReturnsModule` | Return/replacement eligibility checks · return lifecycle management |
| `SellersModule` | Seller onboarding · KYC verification (GSTIN + PAN) · seller profile management |

### Intelligence Layer

| Module | Purpose |
|--------|---------|
| `AiModule` | Content-based recommendations · regression price forecasting · templated NLG summaries · lexical search ranking · market insights |
| `EmbeddingModule` | pgvector-backed semantic search · NVIDIA embedding API with FNV-1a fallback · cosine similarity product matching |
| `AiopsModule` | Automated anomaly detection · system health monitoring · predictive scaling signals |
| `AiosModule` | AI orchestration service — routes between chat, guard, and embed models |
| `ThreatModule` | Real-time threat detection · request heuristics · IP velocity analysis · geolocation anomaly flagging |

### Platform Services

| Module | Purpose |
|--------|---------|
| `CmsModule` | Homepage ad grid (8-column slots) · feature flag toggles · public reads / admin-only writes |
| `ReleasesModule` | App version management per platform (`windows`·`mac`·`android`·`ios`) · channels (`stable`·`beta`) · staged rollout (`rolloutPct` 0–100) · mandatory update flags |
| `GamificationModule` | Loyalty tokens · reward tiers · seller performance ranking · event tracking via Redis/BullMQ |
| `SocialModule` | Community features · social interactions · user engagement |
| `CampaignsModule` | Marketing campaign orchestration · targeted promotions |
| `CouponsModule` / `DiscountsModule` | Coupon generation and validation · dynamic discount rules |
| `SubscriptionsModule` | Recurring order management · subscription billing |
| `NotificationsModule` / `AlertsModule` | Multi-channel notification fan-out (email/push/in-app) · admin alerting |
| `SupportModule` | Customer support ticket system · AI-triaged routing |
| `RealtimeModule` | WebSocket gateway · `EntityChangeInterceptor` broadcasts mutations to open admin sessions for live cache invalidation |
| `SchedulerModule` | Cron-based background jobs · scheduled task orchestration |

### Infrastructure

| Module | Purpose |
|--------|---------|
| `PrismaModule` | Global database access via Prisma 5 · SQLite (dev) / PostgreSQL 16 (prod) |
| `CacheModule` | Redis-backed caching layer · hot-read optimization |
| `StorageModule` | MinIO/S3-compatible object storage · signed URL generation |
| `UploadsModule` | File upload pipeline · image processing |
| `RbacModule` | Fine-grained permission system beyond the 3-role model |
| `AuditModule` | Immutable audit trail of admin mutations |
| `AnalyticsModule` / `ExecutiveModule` | Real-time dashboards · GMV tracking · Recharts-powered visualizations |
| `DbadminModule` | Database administration utilities |
| `HealthModule` | Liveness probe · DB row counts · `/api/health` endpoint |
| `DocumentsModule` | AWB/shipping document management |
| `SalesModule` | Sales analytics and reporting |
| `SettingsModule` | Platform-wide configuration management |
| `AddressesModule` | Customer address CRUD · default address management |

### Global Guards & Interceptors

| Guard/Interceptor | Scope | Purpose |
|---|---|---|
| `ThrottlerGuard` | Global `APP_GUARD` | Redis-backed rate limiting — 120 req/min default, per-route `@Throttle` overrides |
| `JwtAuthGuard` | Per-route | Verifies `Authorization: Bearer` access JWT, populates `req.user` |
| `RolesGuard` | Per-route | Checks `@Roles(...)` decorator against `req.user.role` |
| `EntityChangeInterceptor` | Global `APP_INTERCEPTOR` | Broadcasts mutations over WebSocket so admin UIs invalidate caches live |

---

## 🤖 On-Device AI Pipeline

The `ai-training/` directory contains a complete, production-grade training kit for three specialized models that run entirely on-device within a **4 GB memory budget**:

| Model | Base | Format | Size | Purpose |
|-------|------|--------|------|---------|
| **Cogni-Chat** | Qwen2.5-1.5B-Instruct | GGUF Q8_0 | ~1.60 GB | All chat, tool-calling, JSON generation — role-conditioned for all 4 user roles |
| **Cogni-Guard** | DeBERTa-v3-small | ONNX int8 | ~0.09 GB | Injection/jailbreak classifier — runs *before* every LLM inference |
| **Cogni-Embed** | BGE-small-en-v1.5 | GGUF Q8_0 | ~0.13 GB | Real semantic search — replaces the FNV-1a lexical fallback |

**Training pipeline** (6-stage data build → QLoRA fine-tune → merge & quantize → eval):
- **Data stages**: Public dataset download → synthetic tool-calling trace generation → adversarial safety corpus → role-conditioned FAQ pairs → merge/dedupe/split → pre-flight validation gate
- **`60_validate.py`** blocks training on malformed records, train/test leakage, missing safety data, and any state-changing tool call that lacks a confirmation exchange
- **`autotune.py`** runs 14 candidate shapes (largest first) with real forward/backward passes to find the maximum sequence length that fits in VRAM
- **Security model**: The role decides *which tools exist* — capabilities the caller may not use are never advertised to the model. Three layers enforce this: registry filtering, server authorization via JWT + RBAC, and ownership scoping that rewrites queries to filter by the caller's ID

---

## 🎨 Design System

The storefront's visual language is a curated system of **HSL CSS-variable tokens**, shared via a Tailwind preset across all workspaces:

| Element | Implementation |
|---------|---------------|
| **Aurora gradient** | `#7C3AED` (violet) → `#DB2777` (magenta) → `#06B6D4` (cyan) · 18s infinite pan animation |
| **Glassmorphism** | `.glass` — `backdrop-blur-xl bg-white/5 border-white/10` · `.glass-strong` variant |
| **Grain overlay** | SVG `feTurbulence` fractal noise · `mix-blend-mode: overlay` · applied to `<body>` globally |
| **Typography** | Display: **Sora** (500–800) · Body: **Inter** · `font-feature-settings: "ss01","cv01"` |
| **Motion stack** | Framer Motion (scroll-reveal, gestures) · GSAP (timelines) · Lenis (smooth scroll, `lerp: 0.1`) · AutoAnimate (list transitions) |
| **Dark-first theming** | `next-themes` with `defaultTheme="dark"` · `.dark` class swaps all HSL variables |
| **Component primitives** | Radix UI + `class-variance-authority` + `clsx`/`tailwind-merge` · Icons: Lucide · Toasts: Sonner |

---

## 🐳 Infrastructure (Docker Compose)

Docker runs the stateful data services only — the three Node.js applications run on the host for fast reload and native debugging:

| Service | Image | Purpose | Default Port |
|---------|-------|---------|-------------|
| **PostgreSQL** | `pgvector/pgvector:pg16` | Transactional DB + vector embeddings | `:5432` |
| **Redis** | `redis:7-alpine` | Cache · rate-limit counters · BullMQ · Socket.IO fan-out | `:6379` |
| **MinIO** | `minio/minio:latest` | S3-compatible object storage (seller uploads, generated PDFs) | `:9000` / `:9001` |
| **Meilisearch** | `getmeili/meilisearch:v1.11` | Product search + faceted filters *(profile-gated)* | `:7700` |
| **ClickHouse** | `clickhouse/clickhouse-server:24-alpine` | Columnar analytics event store *(profile-gated)* | `:8123` |

All containers run with `no-new-privileges` security hardening and health checks.

---

## ☸️ Kubernetes Deployment

Production-grade K8s manifests in `deploy/k8s/` define Deployments, Services, Ingress, HPA (Horizontal Pod Autoscaler), PDB (Pod Disruption Budgets), and NetworkPolicies for the complete stack.

---

## 📸 Visual Showcase

A comprehensive visual walkthrough of all 12 key interfaces — from the aurora-gradient hero to the executive analytics dashboard — with technical deep-dives explaining how each feature works under the hood.

**👉 [View the full SHOWCASE.md →](SHOWCASE.md)**

---

## 🔐 Security

JWT auth with stateless verification · 3-role RBAC enforced server-side · Redis-backed global rate limiting · Prisma parameterized queries (zero raw SQL) · Helmet security headers · CORS allowlist · `class-validator` input sanitization · AI prompt injection defense via Cogni-Guard.

**👉 [Read the full Security Policy →](SECURITY.md)**

---

## 📄 License

This project's public documentation and showcase assets are available under the **MIT License**. See the [LICENSE](LICENSE) file for the full text.

---

<div align="center">
  <sub>Engineered by <a href="https://github.com/gugulothubhavith"><b>Gugulothu Bhavith</b></a></sub>
</div>
