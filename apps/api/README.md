# CogniBazaar — Core API

The modular **NestJS 10** + **Prisma 5** backend API powering the storefront, seller portal, admin control plane, desktop clients, and mobile apps.

## Highlights

- **42 feature/infrastructure modules** (`43` `*.module.ts` files including `AppModule`).
- **61 Prisma models** on a single unified **PostgreSQL 16 + `pgvector`** schema (`prisma/schema.prisma`) with versioned SQL migrations (`prisma/migrations/`).
- **Security & Auth:** Argon2id password hashing (with legacy bcrypt rehash), JWT access tokens, scoped `httpOnly` refresh cookies (`cb_refresh`), TOTP 2FA, Google/Apple/Microsoft OAuth, RBAC + fine-grained staff permissions, Redis-backed rate limiting, Helmet with explicit CSP, fail-closed env validation, raw-body Razorpay webhook verification, and `ThreatModule`.
- **Realtime & Observability:** Socket.IO (`EntityChangeInterceptor` + Redis pub/sub adapter), Prometheus `/metrics` (token-protected via `METRICS_TOKEN`), and Swagger UI at `/api/docs` (dev only).
- **Documents:** PDF generation (invoices, labels, packing slips, certificates) with SHA-256 `CBV-*` verification keys and HMAC-SHA256 signatures.

## Run

Configuration is single-sourced from the repository-root `.env` (see [`/.env.example`](../../.env.example) and [`/SETUP.md`](../../SETUP.md)).

```bash
# From the repository root
npm run docker:data
npm run generate --workspace @cognibazaar/db
npm run migrate:deploy --workspace @cognibazaar/db
npm run db:seed
npm run dev:api     # → http://localhost:4000/api  (Swagger: /api/docs)
```

## Scripts & Tests

```bash
npm run typecheck --workspace @cognibazaar/api
npm test --workspace @cognibazaar/api
npm run test:e2e --workspace @cognibazaar/api
npm run build --workspace @cognibazaar/api
npm run prisma:studio --workspace @cognibazaar/api
```
