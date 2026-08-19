# 🛡️ Security Policy

At **CogniBazaar**, security is architected into every layer — from Kubernetes network policies and Rust memory safety to AI prompt-injection classifiers. This document covers our supported versions, vulnerability disclosure process, and the specific security controls enforced in the codebase.

---

## ✅ Supported Versions

| Version | Status | Notes |
|---------|--------|-------|
| `v1.0.x` | 🟢 **Actively supported** | Current stable release. Receives all security patches. |
| `v0.1.x` | 🟡 **Maintenance** | Critical security patches only. EOL: Q4 2026. |
| `< 0.1` | 🔴 **Unsupported** | No patches. Upgrade immediately. |

---

## 🚨 Reporting a Vulnerability

We practice **Coordinated Vulnerability Disclosure**. If you discover a security flaw:

1. **Do NOT open a public GitHub issue.**
2. **Email** a detailed report to the repository owner.
3. **Include**: vulnerability type (XSS, SQLi, CSRF, IDOR, prompt injection, etc.), reproduction steps, PoC code/video, environment details, and any suggested mitigations.

### Response SLA

| Stage | Timeline |
|-------|----------|
| Acknowledgment | Within **24 hours** |
| Triage & CVSS assessment | Within **3 business days** |
| High-severity patch | Within **7–14 days** |
| Public advisory + attribution | After fix is deployed (with your permission) |

---

## 🔐 Implemented Security Controls

These controls are **verified in the codebase today**, with source references to the actual files that implement them.

### 1. Authentication & Token Management

| Control | Implementation |
|---------|---------------|
| **JWT access + refresh tokens** | `@nestjs/jwt` with separate signing secrets. Access TTL: `900s` (15 min), Refresh TTL: `7d`. Configured via `JWT_ACCESS_SECRET` / `JWT_REFRESH_SECRET` env vars. |
| **Stateless verification** | `JwtAuthGuard` verifies the `Authorization: Bearer` header on every protected request. No server-side session state — the API can be horizontally replicated with zero sticky sessions. |
| **Password hashing** | `bcryptjs` with cost factor **10**. Only `passwordHash` is stored. Hashes are stripped from every API response via a `safe()` transform. |
| **Role-based access control (RBAC)** | Three roles: `customer` · `seller` · `admin`. `RolesGuard` reads `@Roles(...)` metadata and validates against the verified JWT payload (`req.user.role`). Role is checked from the **signed token**, never from the request body. |
| **Server-side enforcement** | Admin endpoints (`/auth/users`, `/cms/*` writes, `/releases` writes) reject non-admin callers server-side — the admin UI cannot bypass this. |

### 2. API Hardening

| Control | Implementation |
|---------|---------------|
| **Global rate limiting** | `@nestjs/throttler` with **Redis-backed storage** (`RedisThrottlerStorage`). Default: 120 requests / 60 seconds. Per-route overrides via `@Throttle`. Counters are shared across all API instances. |
| **Helmet** | `app.use(helmet())` sets secure HTTP headers: `Strict-Transport-Security`, `X-Content-Type-Options`, `X-Frame-Options`, `X-XSS-Protection`, etc. |
| **CORS allowlist** | Explicit origin list from `CORS_ORIGIN` env var (default: `localhost:3000,4200,4173`). `credentials: true`. No wildcards. |
| **Input validation** | Global `ValidationPipe` with `whitelist: true` and `transform: true`. DTOs use `class-validator` decorators (`@IsEmail`, `@MinLength`, `@IsIn`, `@Min/@Max`, `@ValidateNested`). Unknown fields are silently stripped — mass-assignment is impossible. |
| **SQL injection prevention** | **All** database access goes through **Prisma** (parameterized queries / prepared statements). Zero raw SQL strings anywhere in the codebase. |
| **Audit trail** | `AuditModule` records admin mutations (ads, flags, releases, user management) as immutable audit events. |
| **Entity change broadcast** | `EntityChangeInterceptor` (global `APP_INTERCEPTOR`) announces mutations over WebSocket so open admin sessions invalidate their caches — prevents stale-state security decisions. |

### 3. AI & Model Security

| Control | Implementation |
|---------|---------------|
| **Prompt injection classifier** | **Cogni-Guard** (DeBERTa-v3-small, ONNX int8) runs *before* every LLM inference. Adversarial inputs are classified and blocked before reaching the chat model. |
| **Tool-level access control** | The user's role determines **which tools exist** in the model's context. Capabilities the caller may not use are never advertised to the model, never described in its context, and are refused by the server even if hallucinated. |
| **Three-layer enforcement** | (1) Registry filtering (`cogni/tools.py`), (2) Server authorization via JWT + RBAC (`AiPolicyService`), (3) Ownership scoping that rewrites every query to filter by the caller's own ID. |
| **Field-level redaction** | Runs on every AI result at every privilege level — including admin. |
| **PII scrubbing** | Training datasets are scrubbed of personally identifiable information before model fine-tuning. |
| **Validation gate** | `60_validate.py` blocks training on any state-changing tool call that lacks a confirmation exchange. |

### 4. Threat Detection

| Control | Implementation |
|---------|---------------|
| **`ThreatModule`** | Real-time analysis of request heuristics: IP velocity, geolocation hopping, behavioral anomalies. Flags or soft-bans malicious actors. |
| **`SecurityModule`** | Centralized security policy enforcement and incident response coordination. |

### 5. Infrastructure Security

| Control | Implementation |
|---------|---------------|
| **Container hardening** | All Docker containers run with `security_opt: no-new-privileges:true` — prevents privilege escalation via setuid binaries. |
| **Resource limits** | PostgreSQL: 1GB / 2 CPU · Redis: 256MB / 0.5 CPU · MinIO: 512MB / 1 CPU — enforced via Docker Compose `mem_limit` / `cpus`. |
| **Health checks** | Every container defines health checks with interval, timeout, retries, and start period. |
| **pgvector image** | PostgreSQL uses `pgvector/pgvector:pg16` instead of stock postgres — the embedding module stores vectors, and the extension is pre-installed to avoid container recreation. |
| **K8s Network Policies** | Production manifests in `deploy/k8s/` define strict pod-to-pod communication rules via NetworkPolicy. |
| **K8s PDB** | Pod Disruption Budgets ensure high availability during node draining. |
| **K8s HPA** | Horizontal Pod Autoscaler scales API replicas based on load. |
| **Desktop memory safety** | macOS and Windows clients are built with **Rust** (Tauri) — inherent protection against buffer overflows and use-after-free exploits. |

### 6. Cryptography & Data Protection

| Control | Implementation |
|---------|---------------|
| **Separate signing secrets** | Access and refresh JWTs use different secrets — compromising one does not compromise the other. |
| **Environment isolation** | `.env` files are gitignored. Secrets default to `change_me` in `.env.example` — the app refuses to start with defaults in production. |
| **Env validation** | `validateEnv` (Zod-based) runs at API bootstrap and fails fast on missing or malformed environment variables. |

---

## ⚠️ Deployment Checklist

Before any non-local deployment, operators **MUST**:

- [ ] Replace `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET` with cryptographically strong random values
- [ ] Serve all traffic over **HTTPS / TLS 1.2+**
- [ ] Lock `CORS_ORIGIN` to actual production domains (no `localhost`)
- [ ] Move secrets from `.env` into a managed secret store (Vault, AWS Secrets Manager, K8s Secrets with KMS encryption)
- [ ] Ensure PostgreSQL, Redis, and MinIO are in a private subnet — never exposed to the public internet
- [ ] Run Node.js processes as a non-root user inside containers
- [ ] Enable PostgreSQL and MinIO storage-level encryption at rest
- [ ] Configure `REDIS_URL` so rate-limit counters are shared across API instances

---

## 🗺️ Security Roadmap

| Control | Status |
|---------|--------|
| MFA / TOTP (honor `twoFactorEnabled` column) | Planned |
| Refresh token rotation + revocation + device/session store | Planned |
| OAuth / social login (federated sign-in) | Planned |
| CSRF protection (if cookie-based auth is adopted) | Planned |
| CSP hardening beyond Helmet defaults | Planned |
| Argon2id password hashing (upgrade from bcrypt) | Planned |
| HttpOnly/SameSite secure cookies | Planned |
| Dependency / secrets scanning in CI | Planned |
| Breached-password checks | Planned |
