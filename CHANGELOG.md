# Changelog

All notable changes to **CogniBazaar** will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.1.0] - 2026-12-23

### Added
- **Full public monorepo release** covering all platforms:
  - `apps/web`: Next.js 15 storefront & seller portal (59 routes, 6 locales, dark/light themes, 3D viewer, cart, checkout, accounts, seller hub, legal pages, AI assistant widget).
  - `apps/admin`: Vite 6 + React 19 admin control plane (33 pages: executive dashboard, analytics, SOC/threat ops, catalog, sellers, CMS, ads, banners, campaigns, coupons, discounts, orders, returns, invoices, staff RBAC, releases, database browser, scheduler, AI OS).
  - `apps/api`: NestJS 10 backend API with 42 domain/infrastructure modules (43 `*.module.ts` incl. `AppModule`), 61 Prisma models on PostgreSQL 16 + `pgvector`, versioned SQL migrations, Argon2id auth, scoped `httpOnly` refresh cookies (`cb_refresh`), TOTP 2FA, social OAuth (Google/Apple/Microsoft), RBAC/permissions, rate limiting, WebSocket realtime sync, tamper-evident PDF generation, Prometheus `/metrics`, and fail-closed env validation.
  - `packages/`: Shared `brand`, `config`, `db`, `types`, and `ui` workspaces.
  - `desktop/`: Tauri v2 shells for Windows and macOS with updater channel configuration.
  - `mobile/`: Expo 52 / React Native 0.76.5 apps for Android and iOS.
  - `deploy/k8s/cognibazaar.yaml`: Hardened reference Kubernetes manifests (restricted Pod Security, default-deny NetworkPolicies, PDBs, HPAs, TLS Ingress).
  - `docker-compose.yml`: Local PostgreSQL 16 (`pgvector`), Redis 7, MinIO, and profile-gated Meilisearch & ClickHouse.
  - `e2e/`: Playwright end-to-end test configuration and storefront smoke tests.
- Complete documentation suite: `README.md`, `SETUP.md`, `ARCHITECTURE.md`, `SECURITY.md`, `SHOWCASE.md`, `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, `apps/web/README.md`, `apps/api/README.md`, updated `apps/admin/README.md`, `packages/db/README.md`, and `desktop/RELEASE.md`.
- Repository automation & templates: `.github/workflows/ci.yml`, `.github/dependabot.yml`, `.github/PULL_REQUEST_TEMPLATE.md`, `.github/ISSUE_TEMPLATE/`, and `.gitattributes`.

### Changed
- Replaced deny-by-default `.gitignore` with a standard monorepo ignore list protecting secrets, `.env*`, backups, local DBs, uploads, generated sample PDFs, raw design mockups (`SS/`), build outputs, and signing keys.
- Aligned all 13 `package.json` manifests with the repository **MIT License** and unified PostgreSQL descriptions.
- Updated `.env.example`, `apps/api/.env.example`, and `apps/admin/.env.example` (including `COOKIE_DOMAIN` and `VITE_USE_POLLING`).
- Anonymized personal email/name comment and test fixtures in `password-policy.service.ts` and `password-policy.service.spec.ts`.
- Updated `SECURITY.md`, `README.md`, and `SHOWCASE.md` to accurately reflect implemented controls and architecture.
