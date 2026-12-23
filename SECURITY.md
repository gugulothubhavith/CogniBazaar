# Security Policy

At **CogniBazaar**, security controls are built directly into the API, database layer, authentication pipeline, container configs, and reference Kubernetes manifests. This document covers supported versions, how to report vulnerabilities, controls verified in the codebase today, and production deployment requirements.

---

## Supported Versions

| Version | Status | Notes |
|---|---|---|
| `0.1.x` (`main`) | Active development | Receives security fixes on the default branch |
| `< 0.1.0` | Unsupported | Upgrade to the latest commit on `main` |

---

## Reporting a Vulnerability

Please use **Coordinated Vulnerability Disclosure**:

1. **Do NOT open a public GitHub issue** for security vulnerabilities.
2. Open a private **GitHub Security Advisory** (`Security` tab → *Report a vulnerability*) or contact the repository owner privately via GitHub.
3. Include:
   - Vulnerability class (e.g., XSS, SQLi, IDOR, auth bypass, CSRF, SSRF, DoS)
   - Reproduction steps or proof-of-concept
   - Affected file paths / endpoints and potential impact
   - Suggested remediation, if known

### Target Response SLA

| Stage | Timeline |
|---|---|
| Initial acknowledgment | Within **48 hours** |
| Triage & severity assessment | Within **5 business days** |
| Critical/high-severity fix | Target **7–14 days** |
| Public disclosure / advisory | Coordinated after a fix is available |

---

## Implemented Security Controls

All controls listed below are verified directly in this repository.

### 1. Authentication, Passwords & Session Management

| Control | Implementation |
|---|---|
| **Password hashing (Argon2id)** | `@node-rs/argon2` (`memoryCost: 19_456`, `timeCost: 2`, `parallelism: 1`) in [`apps/api/src/security/password.service.ts`](apps/api/src/security/password.service.ts), with transparent legacy bcrypt verification (`$2a/$2b/$2y`) and `needsRehash()` upgrade-on-login. |
| **Password policy** | Complexity, length, repetition, and contextual checks (rejects passwords containing the account's name or email tokens) in [`apps/api/src/security/password-policy.service.ts`](apps/api/src/security/password-policy.service.ts). |
| **JWT access + refresh tokens** | Separate signing secrets (`JWT_ACCESS_SECRET` / `JWT_REFRESH_SECRET`). Access TTL defaults to `900s` (15m), refresh TTL defaults to `7d`. |
| **Scoped `httpOnly` refresh cookie** | `cb_refresh` cookie set with `httpOnly: true`, `SameSite=Lax`, `path=/api/auth`, and `secure` in production ([`apps/api/src/auth/refresh-cookie.ts`](apps/api/src/auth/refresh-cookie.ts)). Only sent to `/api/auth` endpoints — inaccessible to browser JavaScript. |
| **MFA / TOTP (RFC 6238)** | Authenticator-app enrolment and constant-time verification via `otplib` + `qrcode` ([`apps/api/src/security/two-factor.service.ts`](apps/api/src/security/two-factor.service.ts)). |
| **Social OAuth** | Google, Apple, and Microsoft OAuth flows ([`apps/api/src/security/social-oauth.service.ts`](apps/api/src/security/social-oauth.service.ts)), enabled only when provider credentials are configured. |
| **Account lockout & email OTP** | Failed-login tracking (`failedLoginCount`, `lockedUntil`), email OTP verification (`email-otp.service.ts`), password reset (`password-reset.service.ts`), and right-to-erasure grace window (`account-purge.service.ts`). |
| **RBAC & fine-grained permissions** | `RolesGuard` validates roles (`customer`, `seller`, `admin`) from the signed JWT; `PermissionsGuard` + `RbacModule` enforce granular staff permissions server-side. |

### 2. API Hardening & Observability

| Control | Implementation |
|---|---|
| **Global rate limiting** | `@nestjs/throttler` (`120 req / 60s` default) with shared **Redis** storage (`RedisThrottlerStorage` in `RateLimitModule`) and per-route `@Throttle` overrides. |
| **Helmet + explicit CSP** | Configured in [`apps/api/src/main.ts`](apps/api/src/main.ts) with `default-src`, `script-src`, `style-src`, `img-src`, `connect-src`, `frame-ancestors 'none'`, `object-src 'none'`, and `upgradeInsecureRequests` in production. |
| **CORS allow-list** | Explicit origins from `CORS_ORIGIN` (no `*` allowed in production when credentials are enabled). |
| **Input validation** | Global `ValidationPipe` with `whitelist: true`, `transform: true`, and `forbidNonWhitelisted: true` — rejects unknown properties to prevent mass assignment. |
| **SQL injection protection** | Prisma parameterized queries across all 61 models in PostgreSQL. |
| **Fail-closed env validation** | [`apps/api/src/config/env.validation.ts`](apps/api/src/config/env.validation.ts) refuses to boot in production on missing/short/placeholder secrets, wildcard CORS, missing `METRICS_TOKEN`, or `PAYMENTS_PROVIDER != "razorpay"`. |
| **Protected Prometheus metrics** | `GET /metrics` fails closed in production and verifies `METRICS_TOKEN` using `crypto.timingSafeEqual` ([`apps/api/src/main.ts`](apps/api/src/main.ts)). |
| **Webhook signature integrity** | `rawBody: true` preserves exact request bytes for Razorpay HMAC signature verification. |
| **Tamper-evident documents** | Generated PDFs carry a public SHA-256 `CBV-*` verification key and HMAC-SHA256 signature verified with `timingSafeEqual` ([`apps/api/src/documents/sign.service.ts`](apps/api/src/documents/sign.service.ts)). |
| **Audit trail & threat detection** | `AuditModule` logs sensitive mutations; `ThreatModule` + `attack-detection.middleware.ts` monitor request heuristics, velocity anomalies, and IP allow-lists (`THREAT_IP_ALLOWLIST`). |

### 3. Infrastructure & Client Security

| Control | Implementation |
|---|---|
| **Docker Compose hardening** | `security_opt: no-new-privileges:true`, CPU/memory limits, and health checks on all services in [`docker-compose.yml`](docker-compose.yml). |
| **Kubernetes reference topology** | [`deploy/k8s/cognibazaar.yaml`](deploy/k8s/cognibazaar.yaml) sets `pod-security.kubernetes.io/enforce: restricted`, default-deny `NetworkPolicy`, non-root users, dropped Linux capabilities, `RuntimeDefault` seccomp profile, PDBs, HPAs, and TLS Ingress. |
| **Secret isolation** | `.gitignore` blocks `.env*` (except `.env.example`), `.backup/`, `backups/`, `*.db`, `*.pem`/`*.key`/`*.p12`/`*.pfx`/`*.p8`/`*.keystore`/`*.jks`, and runtime uploads. |
| **Desktop memory safety** | Windows and macOS desktop shells use Tauri v2 (Rust core + OS WebView) with strict CSP rules in `tauri.conf.json`. |

---

## Known Dependency Notes

Root [`package.json`](package.json) documents security `overrides` (`postcss`, `lodash`, `js-yaml`) plus two upstream transitive dependencies that require framework major upgrades to remediate completely:

- **`sharp` (`<0.35.0`)** — optional dependency pinned by Next.js 15; requires upgrading to Next.js 16.
- **`multer` (`<=2.1.1`)** — pinned by `@nestjs/platform-express` 10; requires upgrading to `@nestjs/platform-express` 11.

Track upgrades carefully before exposing file-upload or image-optimization endpoints directly to untrusted traffic.

---

## Production Deployment Checklist

Before any non-local deployment, operators **must**:

- [ ] Replace `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `DOC_SIGNING_SECRET`, `REVALIDATE_SECRET`, and `METRICS_TOKEN` with unique cryptographically random values
- [ ] Set `PAYMENTS_PROVIDER=razorpay` with live Razorpay keys and webhook secret (never run `sandbox` in production)
- [ ] Terminate all traffic over **HTTPS / TLS 1.2+** and lock `CORS_ORIGIN`, `PUBLIC_WEB_URL`, `PUBLIC_API_URL`, and `PUBLIC_ADMIN_URL` to production domains
- [ ] Configure `COOKIE_DOMAIN` appropriately if web and API sit on sibling subdomains
- [ ] Keep `ALLOW_DB_RESTORE` and `FORCE_SEED` unset/false in production
- [ ] Override `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` and never deploy default dev demo credentials
- [ ] Disable public Swagger docs (automatic when `NODE_ENV=production`)
- [ ] Store secrets in a managed secret store (Vault, Cloud Secret Manager, Sealed Secrets / External Secrets Operator) — never in Git or container images
- [ ] Keep PostgreSQL, Redis, MinIO, Meilisearch, and ClickHouse on private networks with authentication and encryption at rest
- [ ] Replace local `uploads/` disk storage with S3/R2/GCS behind a CDN

---

## Security Roadmap

| Item | Status |
|---|---|
| Stricter CSP nonces / removal of `'unsafe-inline'` for production Swagger/Next routes | Planned |
| Framework major upgrades (Next.js 16 / NestJS 11) to clear `sharp` and `multer` advisories | Planned |
| Breached-password check integration (k-anonymity API) | Planned |
| Automated SAST / secret scanning (CodeQL, gitleaks) in GitHub Actions | Planned |
| Signed Tauri updater keys & mobile EAS build credentials in CI | Planned |
