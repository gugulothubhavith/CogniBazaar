# @cognibazaar/db

Database script delegation package for CogniBazaar.

## Schema & Migrations

The **canonical Prisma schema and SQL migrations live in `apps/api/prisma/`**, colocated with the API so the generated client stays in sync:

| Path | Purpose |
|---|---|
| `apps/api/prisma/schema.prisma` | Unified **PostgreSQL** schema (**61 models**) used in every environment |
| `apps/api/prisma/migrations/` | Versioned PostgreSQL SQL migrations |
| `apps/api/prisma/seed.ts` | Development seed (12 categories, 1 demo seller, 72 products, ads, coupons, plans, flags, local dev accounts) |

Start PostgreSQL 16 (with `pgvector`) from the repository root:

```bash
npm run docker:data
```

## Scripts

```bash
# Generate Prisma client
npm run generate --workspace @cognibazaar/db

# Apply committed migrations (DATABASE_URL must point at PostgreSQL)
npm run migrate:deploy --workspace @cognibazaar/db

# Seed local development data (delegates to @cognibazaar/api)
npm run db:seed
# or directly:
npm run seed --workspace @cognibazaar/db
```

> **Note:** Default seeded accounts (`admin@cognibazaar.dev`, `customer@cognibazaar.dev`, `seller@cognibazaar.dev`) are for local evaluation only. Override `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` in `.env` and never run `db:seed` against production data (`FORCE_SEED` guards production environments).
