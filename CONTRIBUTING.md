# Contributing to CogniBazaar

Thank you for your interest in contributing to **CogniBazaar**! This guide covers local setup, coding conventions, checks, and the pull request process.

## Code of Conduct

Please read and follow our [Code of Conduct](CODE_OF_CONDUCT.md) in all project spaces.

## Reporting Security Issues

Do **not** open public issues for security vulnerabilities. Follow [SECURITY.md](SECURITY.md) to report them privately.

## Prerequisites

- **Node.js >= 20** and **npm >= 10** (see [`.nvmrc`](.nvmrc))
- **Docker** (for PostgreSQL 16 + pgvector, Redis 7, and MinIO)
- Optional: **Rust (`rustup`)** for `desktop/` (Tauri v2) and **Expo** tooling for `mobile/`

## Local Development Setup

```bash
git clone https://github.com/gugulothubhavith/CogniBazaar.git
cd CogniBazaar

cp .env.example .env
# Fill in local JWT_ACCESS_SECRET, JWT_REFRESH_SECRET, and DOC_SIGNING_SECRET

npm install
npm run docker:data
npm run generate --workspace @cognibazaar/db
npm run migrate:deploy --workspace @cognibazaar/db
npm run db:seed
```

Run the apps in separate terminals:

```bash
npm run dev:api     # NestJS API          → http://localhost:4000/api
npm run dev         # Next.js storefront  → http://localhost:3000
npm run dev:admin   # Vite admin portal   → http://localhost:4200
```

## Making Changes

1. Create a focused branch from `main` (e.g., `feat/cart-coupons`, `fix/auth-cookie-expiry`, `docs/setup-guide`).
2. Keep changes minimal, scoped, and consistent with existing architecture and shared packages (`packages/*`).
3. Never commit secrets, `.env` files, local databases, backups, or runtime uploads.
4. Update or add unit tests when changing business logic, security controls, or utilities.
5. Update `.env.example` and relevant docs when adding new configuration variables or endpoints.

## Required Checks Before Opening a PR

Run these from the repository root:

```bash
npm run lint        # Biome formatting & lint rules
npm run typecheck   # TypeScript checks across workspaces
npm test            # Unit test suites (Jest + Vitest)
npm run build       # Production builds for web, admin, and api
```

For storefront end-to-end changes, also run:

```bash
npm run test:e2e
```

## Commit Style

We use [Conventional Commits](https://www.conventionalcommits.org/):

- `feat:` — new feature
- `fix:` — bug fix
- `docs:` — documentation only
- `refactor:` — code change without behavioral change
- `test:` — adding or updating tests
- `chore:` — maintenance, deps, CI, config

## Pull Requests

- Provide a clear summary of *what* changed and *why*.
- Reference any related issues (e.g., `Fixes #12`).
- Include screenshots for UI changes affecting `apps/web`, `apps/admin`, `desktop/`, or `mobile/`.
- Confirm all checks pass locally and in CI.
