# CogniBazaar — Complete Setup Guide

This guide walks through setting up **CogniBazaar** from a fresh clone for local development, running desktop/mobile clients, verifying checks, and preparing for production deployment.

---

## Table of Contents

1. [Prerequisites](#1-prerequisites)
2. [Clone & Install Dependencies](#2-clone--install-dependencies)
3. [Environment Configuration](#3-environment-configuration)
4. [Start Data Services (Docker Compose)](#4-start-data-services-docker-compose)
5. [Database Setup & Seeding](#5-database-setup--seeding)
6. [Run the Web, Admin & API Apps](#6-run-the-web-admin--api-apps)
7. [Demo Evaluation Accounts](#7-demo-evaluation-accounts)
8. [Desktop Clients (Tauri v2)](#8-desktop-clients-tauri-v2)
9. [Mobile Apps (Expo / React Native)](#9-mobile-apps-expo--react-native)
10. [Quality Checks & Testing](#10-quality-checks--testing)
11. [Production Deployment Overview](#11-production-deployment-overview)
12. [Troubleshooting](#12-troubleshooting)

---

## 1. Prerequisites

| Tool | Required Version | Used For |
|---|---|---|
| **Node.js** | `>= 20` (pinned in [`.nvmrc`](.nvmrc)) | All JS/TS apps & workspaces |
| **npm** | `>= 10` | Workspaces & lockfile (`npm ci` / `npm install`) |
| **Docker** (Desktop or Engine) | Recent v24+ with Compose v2 | PostgreSQL 16 (`pgvector`), Redis 7, MinIO, optional Meilisearch & ClickHouse |
| **Git** | Any modern version | Source control |
| **OpenSSL** (or PowerShell) | Optional | Generating cryptographically random secrets |
| **Rust (`rustup`)** | Optional (stable) | `desktop/windows` & `desktop/mac` (Tauri v2) |
| **Windows MSVC Build Tools / Xcode CLT** | Optional | Native desktop compilation |
| **Android Studio / Xcode / Expo Go** | Optional | `mobile/android` & `mobile/ios` |

Verify installed versions:

```bash
node -v
npm -v
docker --version
docker compose version
```

---

## 2. Clone & Install Dependencies

```bash
git clone https://github.com/gugulothubhavith/CogniBazaar.git
cd CogniBazaar
npm install
```

For clean, reproducible installs (such as CI):

```bash
npm ci
```

> **Note:** Desktop (`desktop/*`) and mobile (`mobile/*`) apps are standalone folders outside the root npm `workspaces` list — install their dependencies inside their own folders when working on them (see sections 8 and 9).

---

## 3. Environment Configuration

Configuration is **single-sourced** from the repository-root `.env` file (created from [`.env.example`](.env.example)).

### Copy the template

```bash
# macOS / Linux / Git Bash
cp .env.example .env
```

```powershell
# Windows PowerShell
Copy-Item .env.example .env
```

### Generate required local secrets

Never reuse example placeholders in shared or production environments. Generate three distinct strong secrets:

```bash
# OpenSSL (macOS / Linux / Git Bash)
openssl rand -base64 48
```

```powershell
# Windows PowerShell (no OpenSSL required)
[Convert]::ToBase64String((1..48 | ForEach-Object { Get-Random -Maximum 256 }))
```

Set these in `.env`:

| Variable | Min Length | Purpose |
|---|---|---|
| `JWT_ACCESS_SECRET` | 32 chars | Signs short-lived access JWTs (`JWT_ACCESS_TTL=900s`) |
| `JWT_REFRESH_SECRET` | 32 chars | Signs refresh JWTs (`JWT_REFRESH_TTL=7d`) |
| `DOC_SIGNING_SECRET` | 16 chars | HMAC-SHA256 signing key for PDFs verified at `/verify/<hash>` |
| `REVALIDATE_SECRET` | Optional (dev) | Shared secret for instant Next.js cache revalidation (`POST /api/revalidate`) |
| `METRICS_TOKEN` | 16 chars (**required in prod**) | Bearer token protecting Prometheus `GET /metrics` |

### Core Local Defaults

| Variable | Local Default | Notes |
|---|---|---|
| `NODE_ENV` | `development` | Production enforces strict fail-closed validation |
| `PORT` | `4000` | NestJS API port |
| `DATABASE_URL` | `postgresql://cognibazaar:cognibazaar@localhost:5432/cognibazaar?schema=public` | Matches `docker-compose.yml` |
| `REDIS_URL` | `redis://localhost:6379` | Optional in dev (falls back to in-memory cache/throttler) |
| `CORS_ORIGIN` | `http://localhost:3000,http://localhost:4200` | Explicit comma-separated allow-list (`*` rejected in prod) |
| `PUBLIC_WEB_URL` | `http://localhost:3000` | Storefront origin for links & OAuth callbacks |
| `PUBLIC_API_URL` | `http://localhost:4000` | API origin for QR verification links & callbacks |
| `PUBLIC_ADMIN_URL` | `http://localhost:4200` | Admin origin (allowed in storefront `frame-ancestors` for live previews) |
| `NEXT_PUBLIC_API_URL` | `http://localhost:4000` | Browser-exposed API base URL for `apps/web` |
| `VITE_API_URL` | `http://localhost:4000` | Browser-exposed API base URL for `apps/admin` |
| `VITE_API_PROXY` | *(blank → `:4000`)* | Vite dev-server `/api` proxy target |
| `VITE_USE_POLLING` | *(blank)* | Set `true` inside WSL/Docker bind mounts if HMR misses file changes |
| `COOKIE_DOMAIN` | *(blank)* | Set to `.example.com` in prod when web & API share sibling subdomains |
| `PAYMENTS_PROVIDER` | `sandbox` | Local simulated checkout (**must** be `razorpay` in production) |

> **Security rule:** Variables prefixed with `NEXT_PUBLIC_` or `VITE_` are bundled into client-side JavaScript in plain text. Never put private keys or secrets behind them.

### Optional Integrations (safe to leave blank in dev)

| Integration | Variables | Behavior When Blank |
|---|---|---|
| **NVIDIA NIM AI & Embeddings** | `NVIDIA_API_KEY`, `NVIDIA_BASE_URL`, `NVIDIA_MODEL`, `NVIDIA_EMBED_MODEL` | Falls back to deterministic local heuristics and local vector hashing |
| **Razorpay Payments** | `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` | Use `PAYMENTS_PROVIDER=sandbox` for local testing |
| **Google OAuth** | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_CALLBACK_URL` | Sign-in button stays hidden |
| **Apple OAuth** | `APPLE_CLIENT_ID`, `APPLE_TEAM_ID`, `APPLE_KEY_ID`, `APPLE_PRIVATE_KEY`, `APPLE_CALLBACK_URL` | Sign-in button stays hidden |
| **Microsoft OAuth** | `MICROSOFT_CLIENT_ID`, `MICROSOFT_CLIENT_SECRET`, `MICROSOFT_TENANT_ID`, `MICROSOFT_CALLBACK_URL` | Sign-in button stays hidden |
| **Resend (Email)** | `RESEND_API_KEY`, `EMAIL_FROM` | Logs outbound email instead of sending |
| **Twilio (SMS / WhatsApp)** | `TWILIO_SID`, `TWILIO_TOKEN`, `TWILIO_SMS_FROM`, `TWILIO_WHATSAPP_FROM` | Logs outbound SMS/WhatsApp instead of sending |
| **Firebase Push (FCM)** | `FCM_SERVER_KEY` | Logs push notifications instead of sending |
| **Object Storage (MinIO / S3 / R2)** | `S3_ENDPOINT`, `S3_PUBLIC_URL`, `S3_BUCKET`, `S3_ACCESS_KEY`, `S3_SECRET_KEY`, `S3_REGION` | Defaults to local MinIO at `:9000` |
| **Meilisearch** | `MEILI_HOST`, `MEILI_MASTER_KEY` | Falls back to PostgreSQL search queries |
| **ClickHouse** | `CLICKHOUSE_URL`, `CLICKHOUSE_USER`, `CLICKHOUSE_PASSWORD`, `CLICKHOUSE_DB` | Analytics aggregate directly from PostgreSQL |

---

## 4. Start Data Services (Docker Compose)

[`docker-compose.yml`](docker-compose.yml) runs stateful infrastructure only — Node.js apps run directly on your host for fast reload and debugging.

```bash
# Start core services: PostgreSQL 16 (pgvector), Redis 7, MinIO
npm run docker:data

# Check running containers & health status
docker compose ps
```

### Service Endpoints & Host Port Overrides

| Service | Default Port(s) | Override Env Var(s) |
|---|---|---|
| PostgreSQL 16 (`pgvector/pgvector:pg16`) | `5432` | `POSTGRES_PORT` |
| Redis 7 (`redis:7-alpine`) | `6379` | `REDIS_PORT` |
| MinIO S3 API / Console | `9000` / `9001` | `MINIO_PORT`, `MINIO_CONSOLE_PORT` |
| Meilisearch *(profile: `search`)* | `7700` | `MEILI_PORT` |
| ClickHouse *(profile: `analytics`)* | `8123` (HTTP), `9010` (native) | `CLICKHOUSE_PORT` |

### Optional Profiles & Lifecycle Commands

```bash
docker compose --profile search up -d       # Start Meilisearch
docker compose --profile analytics up -d    # Start ClickHouse
npm run docker:logs                         # Stream logs
npm run docker:down                         # Stop containers (keeps data volumes)
npm run docker:reset                        # Stop containers & wipe data volumes
```

---

## 5. Database Setup & Seeding

The canonical Prisma schema (`61` models) and SQL migrations live in [`apps/api/prisma/`](apps/api/prisma/).

```bash
# 1. Generate the Prisma client
npm run generate --workspace @cognibazaar/db

# 2. Apply all committed PostgreSQL migrations
npm run migrate:deploy --workspace @cognibazaar/db

# 3. Seed demo categories, products, ads, coupons, plans, flags & dev users
npm run db:seed
```

### Useful Database Maintenance Commands

| Command | Effect |
|---|---|
| `npm run prisma:studio --workspace @cognibazaar/api` | Open Prisma Studio GUI in browser |
| `npm run db:reset --workspace @cognibazaar/api` | **Destructive:** resets DB schema and re-runs seed |
| `npm run migrate:dev --workspace @cognibazaar/api` | Create a new migration after editing `schema.prisma` |
| `npm run db:backfill-images --workspace @cognibazaar/api` | Backfill product & order-item images (`-- --force` to overwrite) |
| `npm run db:relabel-cod --workspace @cognibazaar/api` | One-off idempotent relabel of historical COD orders to `legacy_cod` |
| `npm run db:restore-company --workspace @cognibazaar/api` | Restore company profile JSON rows into `AppSetting` |

> **Safety guard:** `FORCE_SEED` and `ALLOW_DB_RESTORE` must remain blank/false in production so destructive operations cannot run accidentally.

---

## 6. Run the Web, Admin & API Apps

Open three terminals at the repository root:

```bash
# Terminal 1 — NestJS API (http://localhost:4000/api · Swagger: /api/docs · Health: /api/health)
npm run dev:api

# Terminal 2 — Next.js storefront & seller portal (http://localhost:3000)
npm run dev

# Terminal 3 — Vite admin control plane (http://localhost:4200)
npm run dev:admin
```

### Windows Quick Launcher

On Windows, run [`cognibazaar.bat`](cognibazaar.bat) for an interactive console menu to start/stop Docker services, launch dev servers, check ports, and run common tasks.

### Verify Everything Is Healthy

- **API health check:** `http://localhost:4000/api/health` → should return `{"status":"ok","service":"cognibazaar-api",...}`
- **Swagger UI (dev only):** `http://localhost:4000/api/docs`
- **Storefront:** `http://localhost:3000`
- **Admin Control Plane:** `http://localhost:4200`
- **MinIO Console:** `http://localhost:9001` (local dev creds: `cognibazaar` / `cognibazaar`)

---

## 7. Demo Evaluation Accounts

When `SEED_ADMIN_PASSWORD` is **not** set in `.env`, `npm run db:seed` creates these local development accounts:

| Role | Email | Default Dev Password |
|---|---|---|
| Admin | `admin@cognibazaar.dev` | `Admin@1234` *(overridden by `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD`)* |
| Seller | `seller@cognibazaar.dev` | `Seller@1234` |
| Customer | `customer@cognibazaar.dev` | `Demo@1234` |

> **Never** keep default seed credentials in any staging or production database.

---

## 8. Desktop Clients (Tauri v2)

Native Windows (`.msi`/`.nsis`) and macOS (`.app`/`.dmg`) wrappers live in [`desktop/windows/`](desktop/windows/) and [`desktop/mac/`](desktop/mac/).

```bash
cd desktop/windows   # or desktop/mac
npm install
npm run icon         # (windows) generates Tauri icons from desktop/app-icon.svg
npm run dev          # launches apps/web (:3000) and opens the native shell
npm run build        # outputs bundles under src-tauri/target/release/bundle
```

Before shipping signed builds, review [`desktop/RELEASE.md`](desktop/RELEASE.md):
- Replace `REPLACE_WITH_TAURI_UPDATER_PUBLIC_KEY` in both `tauri.conf.json` files.
- Point `build.frontendDist` at a static export **or** use the hosted `app.windows[].url`.
- Keep signing certificates and private keys strictly in CI/OS secret stores.

---

## 9. Mobile Apps (Expo / React Native)

Standalone Expo 52 apps live in [`mobile/android/`](mobile/android/) and [`mobile/ios/`](mobile/ios/).

```bash
cd mobile/android    # or mobile/ios
npm install
npm start            # press 'a' for Android emulator or 'i' for iOS simulator
npm run typecheck
```

- **Android Emulator** reaches your host machine API at `http://10.0.2.2:4000`.
- **iOS Simulator** reaches your host machine API at `http://localhost:4000`.
- **Physical devices** must use your dev machine's LAN IP (e.g., `http://192.168.1.20:4000`) or an HTTPS staging URL.
- Replace `REPLACE_WITH_EAS_PROJECT_ID` (and `REPLACE_WITH_APPLE_*` in `mobile/ios/eas.json`) before running Expo EAS cloud builds.

---

## 10. Quality Checks & Testing

Run from the repository root:

```bash
npm run lint        # Biome lint & formatting checks
npm run lint:fix    # Auto-fix Biome formatting/lint issues
npm run typecheck   # TypeScript checks across admin, api, web & types
npm test            # Jest (API) + Vitest (Web & Admin) unit tests
npm run build       # Production builds for all workspaces
npm run test:e2e    # Playwright E2E (requires API running & seeded)
npm run lighthouse  # Lighthouse CI performance/accessibility audit
```

One-time setup for Playwright E2E browsers:

```bash
npx playwright install chromium
```

---

## 11. Production Deployment Overview

1. Review the full checklist in [`SECURITY.md`](SECURITY.md#production-deployment-checklist).
2. Use the hardened reference manifests in [`deploy/k8s/cognibazaar.yaml`](deploy/k8s/cognibazaar.yaml) (namespace Pod Security `restricted`, default-deny `NetworkPolicy`, non-root containers, PDBs, HPAs, TLS Ingress).
3. Replace **all** `CHANGE_ME` Secret values via Sealed Secrets / External Secrets Operator (never commit real secrets).
4. Set `NODE_ENV=production`, `PAYMENTS_PROVIDER=razorpay` with live keys, strong `JWT_*`, `DOC_SIGNING_SECRET`, `METRICS_TOKEN`, `REVALIDATE_SECRET`, and explicit HTTPS `CORS_ORIGIN`.
5. Run managed PostgreSQL (with `pgvector`), managed Redis, and S3/R2/GCS object storage behind private networking and encryption at rest.

---

## 12. Troubleshooting

| Symptom | Fix |
|---|---|
| **Port `5432`, `6379`, or `9000` already in use** | Stop the local native service (e.g., native PostgreSQL) **or** override `POSTGRES_PORT`, `REDIS_PORT`, `MINIO_PORT`, `MINIO_CONSOLE_PORT` in `.env` and update `DATABASE_URL` / `REDIS_URL` to match. |
| **API fails to boot with `Refusing to boot — invalid environment`** | `apps/api/src/config/env.validation.ts` enforces fail-closed rules in production. Replace placeholder/short secrets, set `METRICS_TOKEN`, explicit `CORS_ORIGIN`, and `PAYMENTS_PROVIDER=razorpay`. |
| **Prisma error: client missing or schema mismatch** | Run `npm run generate --workspace @cognibazaar/db` and `npm run migrate:deploy --workspace @cognibazaar/db`. |
| **Redis connection errors in dev** | Either run `npm run docker:data` or leave `REDIS_URL=` blank in `.env` to fall back to in-memory cache/throttler. |
| **Admin live preview iframe blocked** | Ensure `PUBLIC_ADMIN_URL` in `.env` matches the exact origin you open the admin portal on (`http://localhost:4200`). |
| **File changes not detected in WSL / Docker mounts** | Set `VITE_USE_POLLING=true` in `.env`. |
| **Phone cannot reach local API** | Use your machine's LAN IPv4 address for `NEXT_PUBLIC_API_URL` / Expo `apiUrl` and add that origin to `CORS_ORIGIN`. |
| **Corrupted / stale local Docker database** | Run `npm run docker:reset && npm run docker:data` followed by migrate + seed (wipes local dev data). |
