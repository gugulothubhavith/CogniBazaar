# CogniBazaar — Admin Control Plane

The marketplace control plane: a **Vite 6 + React 19** SPA that manages storefront content, release channels, catalog, sellers, orders, support, RBAC, security operations, and platform settings — all wired to the live NestJS API (`apps/api`).

## Highlights

| Area | API Surface |
|---|---|
| **Overview & Executive Analytics** | `catalog`, `analytics`, `executive` |
| **Catalog, Categories & Sellers** | `/catalog/*`, `/sellers/*` |
| **CMS, Ads, Banners & Campaigns** | `/cms/*`, `/campaigns/*`, `/coupons/*`, `/discounts/*` |
| **Orders, Returns, Invoices & Sales** | `/orders/*`, `/returns/*`, `/invoices/*`, `/sales/*` |
| **Feature Flags & App Releases** | `/cms/flags`, `/releases/*` (`windows` · `mac` · `android` · `ios`) |
| **Users, Staff RBAC & Support** | `/auth/users`, `/rbac/*`, `/support/*`, `/notifications/*` |
| **Database, Scheduler, AI OS & SOC** | `/dbadmin/*`, `/scheduler/*`, `/aios/*`, `/aiops/*`, `/threat/*` |

All mutations require an **admin** (or appropriately permissioned staff) JWT enforced server-side by `JwtAuthGuard`, `RolesGuard`, and `PermissionsGuard`.

## Stack

Vite 6 · React 19 · TypeScript · React Router 7 · TanStack Query 5 · Recharts 2 · Socket.IO · Tailwind CSS 3.4 (shared `@cognibazaar/config` preset).

## Run

```bash
# 1) Start PostgreSQL + Redis + MinIO and the API from the repo root
npm run docker:data
npm run dev:api          # → http://localhost:4000

# 2) Start the admin control plane
npm run dev:admin        # → http://localhost:4200
```

In development, Vite proxies `/api` → `http://localhost:4000` (configurable via `VITE_API_PROXY`). For a deployed API, set `VITE_API_URL`.

> **Local dev login:** Configured via `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` in `.env` when running `npm run db:seed` (fallback default in `apps/api/prisma/seed.ts`: `admin@cognibazaar.dev` / `Admin@1234` — **dev only**).

## Build & Test

```bash
npm run typecheck --workspace @cognibazaar/admin
npm test --workspace @cognibazaar/admin
npm run build --workspace @cognibazaar/admin   # tsc --noEmit && vite build
```
