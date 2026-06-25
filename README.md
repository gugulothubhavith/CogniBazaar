<div align="center">

<br />

<h1 align="center">
  <img src="https://raw.githubusercontent.com/gugulothubhavith/CogniBazaar/a79b1bc/assets/logo.svg" alt="CogniBazaar — The Intelligent B2B2C Commerce Platform" width="560" />
</h1>

### The Intelligent B2B2C Commerce Platform

**One platform. Every surface. AI at the core.**

A vertically integrated, multi-surface commerce operating system — a flagship
storefront, an integrated B2B2C seller portal, a real-time admin control plane,
a hardened API, and native desktop & mobile apps — engineered for scale,
conversion, and intelligence, from a single type-safe monorepo.

<br />

<img src="https://raw.githubusercontent.com/gugulothubhavith/CogniBazaar/7cc4bdd8b009ba9fd4f2cb515a8256317355803d/assets/image.png" alt="CogniBazaar Application" width="840" />

<br />

[![Status](https://img.shields.io/badge/status-active%20development-2ea44f?style=for-the-badge)](#-roadmap)
[![Surfaces](https://img.shields.io/badge/surfaces-web%20·%20desktop%20·%20mobile-4F46E5?style=for-the-badge)](#-platform-surfaces)
[![AI](https://img.shields.io/badge/AI-native-F59E0B?style=for-the-badge)](#-ai-native-commerce)
[![Architecture](https://img.shields.io/badge/architecture-monorepo-7C3AED?style=for-the-badge)](#-system-architecture)
[![License](https://img.shields.io/badge/license-proprietary-d73a49?style=for-the-badge)](./LICENSE)

<br />

![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Next.js](https://img.shields.io/badge/Next.js%2015-000000?style=flat-square&logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React%2019-20232A?style=flat-square&logo=react&logoColor=61DAFB)
![NestJS](https://img.shields.io/badge/NestJS-E0234E?style=flat-square&logo=nestjs&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma-2D3748?style=flat-square&logo=prisma&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?style=flat-square&logo=postgresql&logoColor=white)
![Redis](https://img.shields.io/badge/Redis-DC382D?style=flat-square&logo=redis&logoColor=white)
![Tauri](https://img.shields.io/badge/Tauri-24C8DB?style=flat-square&logo=tauri&logoColor=white)
![Expo](https://img.shields.io/badge/Expo-000020?style=flat-square&logo=expo&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-2496ED?style=flat-square&logo=docker&logoColor=white)
![Kubernetes](https://img.shields.io/badge/Kubernetes-326CE5?style=flat-square&logo=kubernetes&logoColor=white)

<br />

> ⚠️ **Closed source.** This is a **public showcase repository**. CogniBazaar's
> source code, data models, ML pipelines, and infrastructure are **proprietary
> and confidential**. This page documents *what* the platform does — not *how*
> it is built. See the [LICENSE](./LICENSE).

</div>

---

## 📑 Table of contents

- [Executive summary](#-executive-summary)
- [The brand](#-the-brand)
- [The opportunity](#-the-opportunity)
- [Why CogniBazaar](#-why-cognibazaar)
- [Platform surfaces](#-platform-surfaces)
- [Capabilities](#-capabilities)
- [AI-native commerce](#-ai-native-commerce)
- [System architecture](#-system-architecture)
- [Technology](#-technology)
- [Engineering principles](#-engineering-principles)
- [Security & compliance](#-security--compliance)
- [Performance & scalability](#-performance--scalability)
- [Observability & reliability](#-observability--reliability)
- [Payments & markets](#-payments--markets)
- [Quality engineering](#-quality-engineering)
- [Roadmap](#-roadmap)
- [Repository status](#-repository-status)
- [FAQ](#-faq)
- [Contact](#-contact)

---

## 🚀 Executive summary

**CogniBazaar** is a next-generation **B2B2C commerce platform** that unifies the
**buyer**, **seller**, and **operator** experiences into one coherent product.
Where conventional commerce stacks are assembled from a storefront plus a sprawl
of third-party plugins, CogniBazaar is engineered top-to-bottom as a single
system: a high-conversion storefront, a self-service seller portal, and a
real-time admin control plane — all sharing **one design system, one API
contract, and one source of truth.**

At its center is an **AI layer** that turns a static catalog into a
conversational, self-merchandising, demand-aware experience: a grounded shopping
assistant for buyers, automated content and pricing intelligence for sellers,
and decision-support copilots for operators.

The platform is **multi-surface by design** — shipping to **web, Windows, macOS,
Android, and iOS** from a single, strongly-typed monorepo — and **multi-tenant
by nature**, with first-class monetization (commissions, subscriptions,
campaigns, and advertising) built into the core rather than bolted on.

<div align="center">

| 🛒 Buyers | 🏪 Sellers | 🎛️ Operators | 🧠 Intelligence |
|:---:|:---:|:---:|:---:|
| Conversion-tuned storefront | Self-service B2B2C portal | Real-time control plane | AI woven through every surface |
| Embedded AI assistant | Inventory & bulk operations | Campaigns, CMS, flags, releases | Grounded, tool-calling models |
| Frictionless checkout | Orders, payouts, insights | Executive analytics & SOC | Graceful heuristic fallback |

</div>

---

## 🎨 The brand

<div align="center">
  <img src="https://raw.githubusercontent.com/gugulothubhavith/CogniBazaar/a79b1bc/assets/logo.svg" alt="CogniBazaar logo" width="420" />
</div>

### Name

**CogniBazaar** fuses **_Cogni_** — from *cognition*, signalling intelligence,
reasoning, and learning — with **_Bazaar_** — the timeless, vibrant marketplace
where buyers and sellers meet. Together: **an intelligent marketplace.** A place
of commerce that *thinks*.

### Positioning & taglines

- **Primary:** *The Intelligent B2B2C Commerce Platform.*
- *One platform. Every surface. AI at the core.*
- *Where commerce thinks.*

### Logo

The mark pairs a **shopping bag** (commerce) with a **spark** (cognition / AI),
set in the brand gradient. It is provided as a crisp, scalable-logo and reads cleanly on both light and dark backgrounds.

### Color palette

| Swatch | Token | Hex | Role |
|---|---|---|---|
| ![](https://img.shields.io/badge/_-4F46E5?style=flat-square) | Cogni Indigo | `#4F46E5` | Primary |
| ![](https://img.shields.io/badge/_-7C3AED?style=flat-square) | Bazaar Violet | `#7C3AED` | Primary alt |
| ![](https://img.shields.io/badge/_-F59E0B?style=flat-square) | Spark Amber | `#F59E0B` | Accent |
| ![](https://img.shields.io/badge/_-10B981?style=flat-square) | Commerce Emerald | `#10B981` | Success |
| ![](https://img.shields.io/badge/_-0F172A?style=flat-square) | Ink | `#0F172A` | Text / dark surface |
| ![](https://img.shields.io/badge/_-94A3B8?style=flat-square) | Slate | `#94A3B8` | Muted / secondary |

### Typography & voice

- **Typography:** a modern, geometric sans for UI and headings; tabular numerics
  for prices and data-dense tables.
- **Voice:** confident, clear, and helpful — premium without pretension.
  Intelligent, never intimidating.

---

## 🌍 The opportunity

Modern multi-vendor commerce demands three things at once, and legacy stacks
force a compromise between them:

1. **A flagship buyer experience** — the polish and speed of a top-tier D2C brand.
2. **Deep marketplace operations** — seller onboarding, inventory, payouts,
   commissions, and governance at scale.
3. **Embedded intelligence** — discovery, merchandising, and pricing that adapt
   in real time.

CogniBazaar is built for **marketplaces and multi-vendor retailers** who refuse
that compromise — delivering the storefront of a flagship brand *and* the
operational depth of an enterprise marketplace *and* AI throughout, **without
stitching together five different vendors to get there.**

---

## ⚔️ Why CogniBazaar

| | Traditional stacks | **CogniBazaar** |
|---|---|---|
| **Architecture** | Storefront + bolt-on plugins | One unified, type-safe platform |
| **Seller experience** | Separate, disjointed tooling | Native B2B2C portal, fully integrated |
| **Intelligence** | Add-on recommendations | AI woven through buyer, seller & ops |
| **Surfaces** | Web only | Web · Desktop · Mobile from one codebase |
| **Operations** | Static config + redeploys | Live control plane — flags, CMS, releases |
| **Monetization** | Flat fees | Commissions, subscriptions, campaigns, ads |
| **Documents** | Manual / external | Built-in invoices & shipping documents |
| **Security ops** | Third-party tooling | In-platform observability & SOC console |

---

## 🧩 Platform surfaces

| Surface | Audience | What it delivers |
|---|---|---|
| 🛒 **Storefront** | Customers | Conversion-optimized browsing, search, cart, checkout, accounts, order tracking, and an embedded AI assistant. |
| 🏪 **Seller Portal** | Retailers & sellers | Self-service onboarding & approval, catalog and inventory management, per-variant stock, bulk operations, orders, payouts, and performance insights. |
| 🎛️ **Admin Control Plane** | Operators | Real-time control of catalog, sellers, users, campaigns, pricing, CMS, feature flags, app releases, analytics, invoicing, and security operations. |
| 🔌 **API** | All surfaces | A hardened, role-aware backend exposing auth, catalog, orders, pricing, payments, CMS, and AI under one versioned contract. |
| 🖥️ **Desktop** | Power users / staff | Native **Windows** & **macOS** applications. |
| 📱 **Mobile** | On-the-go users | Native **Android** & **iOS** applications. |

---

## ✨ Capabilities

CogniBazaar ships a deep, marketplace-grade feature set. Highlights below; expand
each section for the full catalog.

<details open>
<summary><b>🛒 Buyer & storefront</b></summary>

- **Rich catalog** — categories with imagery, product detail pages, media
  galleries, and variants.
- **Discovery & search** — fast browsing and search across the catalog.
- **Per-size / per-variant selection** — accurate, real-time availability down
  to the individual size.
- **Cart & secure checkout** — a frictionless, multi-step purchase flow.
- **Orders & tracking** — order placement, lifecycle status, and history.
- **Customer accounts** — profiles, addresses, and personal order management.
- **Embedded AI assistant** — a draggable, catalog-grounded shopping copilot.
- **Announcement banner** — operator-controlled, real-time storefront messaging.

</details>

<details>
<summary><b>🏪 Seller & B2B2C marketplace</b></summary>

- **Unified seller model** — sellers and retailers managed as one coherent
  entity.
- **Onboarding & approval gating** — registration → verification → approval
  before going live.
- **Catalog management** — create and edit products, upload media, and manage
  structured attributes.
- **Inventory at scale** — per-size/variant stock with an inline, editable grid.
- **Bulk operations** — CSV import and bulk stock updates for high-SKU catalogs.
- **Order management** — accept/reject and fulfill orders.
- **Seller support** — built-in complaints and resolution workflow.
- **Plans & gating** — subscription tiers gate publishing and premium AI features.
- **Insights** — performance and sales visibility for sellers.

</details>

<details>
<summary><b>🎛️ Admin control plane</b></summary>

- **Catalog & categories** — full management, including category imagery.
- **Sellers & users** — lifecycle, roles, and governance.
- **Campaigns, sales & discounts** — scheduled promotions and flexible
  discounting.
- **Pricing & price history** — price management with historical tracking.
- **CMS** — manage storefront content centrally.
- **Feature flags** — toggle capabilities at runtime, no redeploy.
- **App release management** — coordinate desktop & mobile releases.
- **Advertising & placements** — operator-controlled merchandising.
- **Executive dashboard** — platform-wide KPIs, revenue, and analytics.
- **Invoicing** — generate PDF invoices.
- **Logistics documents** — generate shipping / air-waybill (AWB) documents.
- **Scheduler** — recurring jobs for campaigns, pricing, and data operations.
- **Data operations center** — administrative data tooling.
- **AI operations console** — manage and observe the platform's AI layer.
- **Security operations** — observability and threat-response console.

</details>

<details>
<summary><b>💰 Growth & monetization</b></summary>

- **Commission engine** — configurable, **per-category** commissions.
- **Platform fee** — a per-transaction platform fee.
- **Subscription tiers** — a compulsory Business-Seller plan plus premium
  AI-capability plans, with subscription coupons.
- **Capability gating** — monetized features unlocked by plan.
- **Advertising** — operator-controlled placements and announcements.

</details>

<details>
<summary><b>🏢 Enterprise & operations</b></summary>

- **Observability** — operational dashboards across the platform.
- **AIOps** — AI-assisted operations tooling.
- **Threat response / SOC** — an in-admin security operations console.
- **Document generation** — PDF invoices and shipping documents.
- **Automation** — a scheduler for recurring platform jobs.
- **Multi-surface delivery** — coordinated web, desktop, and mobile releases.

</details>

---

## 🧠 AI-native commerce

AI is not a bolt-on feature — it is a **first-class layer** woven across every
surface.

- 🤝 **Conversational shopping assistant** — a **tool-calling** assistant
  **grounded in the live catalog**, embedded directly in the storefront, helping
  customers discover, compare, and decide.
- ✨ **Product intelligence** — automated summaries and content enrichment.
- 📈 **Demand & pricing signals** — recommendations and price-trend insights to
  power merchandising.
- 🔎 **Search assistance** — intelligent, intent-aware discovery.
- 🧭 **Operator copilots** — decision support woven into the admin experience.
- 🛡️ **Provider-flexible & resilient** — built against an OpenAI-compatible
  interface, with custom **domain-tuned, edge-deployable models** on the roadmap,
  and a **graceful heuristic fallback** so intelligence is never a single point
  of failure.

> When external inference is unavailable, the AI layer **degrades gracefully** to
> deterministic heuristics — features stay available, just less magical.

---

## 🏗️ System Architecture

A single, type-safe monorepo with shared contracts across every surface — multiple
client targets, one hardened **API gateway**, a resilient **AI orchestration
layer**, and a horizontally scalable **data tier**. The topology below mirrors how
a real request flows through the platform, layer by layer.

### Topology

```mermaid
%%{init: {'theme':'base','themeVariables':{'fontFamily':'Segoe UI, Helvetica, Arial, sans-serif','primaryColor':'#141a24','primaryTextColor':'#e6e9ef','primaryBorderColor':'#4F46E5','lineColor':'#7C3AED','clusterBkg':'#0d121b','clusterBorder':'#2b3343','edgeLabelBackground':'#0d121b'}}}%%
flowchart TB
    USER(["👤 User · Browser"])
    MOB(["📱 Mobile · iOS / Android"])
    DSK(["🖥️ Desktop · Windows / macOS"])

    subgraph FE["🎨 Frontend Layer"]
        direction LR
        WEB["Storefront<br/>Next.js 15 · React 19"]
        ADM["Admin Control Plane<br/>Vite · React 19"]
    end

    subgraph GW["🛡️ API Gateway"]
        direction TB
        API["NestJS API<br/>modular monolith · :4000"]
        RL["Rate Limiter"]
        JWT["JWT Auth + RBAC<br/>guards · Zod validation"]
    end

    subgraph IDP["🔐 Auth & Identity"]
        direction LR
        CRED["Credentials + JWT<br/>access · refresh"]
        ROLES["RBAC Roles<br/>customer · seller · admin"]
    end

    subgraph DATA["🗄️ Persistent Storage"]
        direction LR
        PG[("PostgreSQL / SQLite<br/>via Prisma")]
        RD[("Redis<br/>cache · sessions")]
        OBJ[("Object Storage<br/>media · invoices · AWB")]
    end

    subgraph AILAYER["🧠 AI Orchestration Layer"]
        direction TB
        ROUTER{"Smart Router"}
        ASSIST["Shopping Assistant<br/>tool-calling · grounded"]
        RECO["Recommendations"]
        PRICE["Price Forecast"]
        SRCH["Semantic Search"]
        SUMM["Product Summaries"]
        INFER["OpenAI-compatible<br/>Inference Provider"]
        HEUR["Heuristic Fallback"]
        ROUTER --> ASSIST
        ROUTER --> RECO
        ROUTER --> PRICE
        ROUTER --> SRCH
        ROUTER --> SUMM
        ASSIST --> INFER
        RECO --> INFER
        ROUTER -.->|"fallback"| HEUR
    end

    subgraph BG["⏱️ Background & Documents"]
        direction LR
        SCH["Scheduler / Workers<br/>campaigns · pricing"]
        DOCS["Document Engine<br/>PDF invoices · AWB"]
    end

    subgraph EXT["🌐 External Integrations"]
        direction LR
        PAY["💳 Razorpay<br/>payments · payouts"]
        NOTIF["📨 Email / SMS / Push"]
    end

    subgraph OPS["📈 Observability & SecOps"]
        direction LR
        OBS["Logs · Metrics · Traces"]
        SOC["Threat Response / SOC"]
    end

    USER --> WEB
    USER --> ADM
    WEB -->|"HTTP / SSE / WebSocket"| API
    ADM -->|"HTTP / REST"| API
    MOB -->|"HTTP / REST"| API
    DSK -->|"HTTP / REST"| API

    API --> RL
    RL --> JWT
    JWT --> CRED
    JWT --> ROLES
    JWT --> ROUTER

    API --> PG
    API --> RD
    API --> OBJ
    ASSIST -->|"catalog grounding"| PG

    API --> SCH
    API --> DOCS
    DOCS --> OBJ
    API --> PAY
    SCH --> NOTIF

    API --> OBS
    API --> SOC

    classDef client fill:#141a24,stroke:#64748b,color:#e2e8f0;
    classDef fe fill:#141a24,stroke:#4F46E5,color:#dfe6f3;
    classDef gw fill:#141a24,stroke:#F59E0B,color:#ffe7b3;
    classDef idp fill:#141a24,stroke:#22d3ee,color:#c8f4fb;
    classDef data fill:#141a24,stroke:#10B981,color:#c9f5e4;
    classDef ai fill:#141a24,stroke:#7C3AED,color:#e7d9ff;
    classDef router fill:#7C3AED,stroke:#F59E0B,color:#ffffff,stroke-width:2px;
    classDef ext fill:#141a24,stroke:#94A3B8,color:#e2e8f0;
    classDef bg fill:#141a24,stroke:#f472b6,color:#fbd0e8;
    classDef ops fill:#141a24,stroke:#ef4444,color:#fecaca;

    class USER,MOB,DSK client;
    class WEB,ADM fe;
    class API,RL,JWT gw;
    class CRED,ROLES idp;
    class PG,RD,OBJ data;
    class ASSIST,RECO,PRICE,SRCH,SUMM,INFER,HEUR ai;
    class ROUTER router;
    class PAY,NOTIF ext;
    class SCH,DOCS bg;
    class OBS,SOC ops;
```

### Layered breakdown

| # | Layer | Key components | Technology | Responsibility |
|---|---|---|---|---|
| 1 | **Client surfaces** | Storefront · Admin · Desktop · Mobile | Next.js 15 · Vite + React 19 · Tauri · Expo | Buyer, seller & operator UX on every device |
| 2 | **Edge & delivery** | CDN · Ingress / load balancer | CDN · Kubernetes ingress | TLS termination, caching, routing |
| 3 | **API gateway** | Rate limiter · JWT auth · RBAC · validation | NestJS | AuthN/Z, request validation, routing |
| 4 | **Domain services** | Catalog · Inventory · Orders · Payments · Sellers · Monetization · Campaigns / CMS / Flags · Documents · Scheduler | NestJS modules | Core business logic |
| 5 | **AI orchestration** | Smart Router · Assistant · Recommendations · Price forecast · Search · Summaries · Fallback | OpenAI-compatible inference + heuristics | Catalog-grounded intelligence |
| 6 | **Data & state** | Relational DB · cache · object store | Prisma · PostgreSQL / SQLite · Redis | Persistence, caching, media & PDFs |
| 7 | **External integrations** | Payments · messaging · inference | Razorpay · Email / SMS / Push | Third-party capabilities |
| 8 | **Observability & SecOps** | Logs · metrics · traces · SOC | In-platform consoles | Reliability & security operations |
| 9 | **Cross-cutting** | Design system · typed contracts · feature flags · i18n | `packages/ui` · `types` · `config` | Consistency & governance |

### Authentication & authorization

```mermaid
sequenceDiagram
    actor U as User
    participant C as Client
    participant G as API Gateway
    participant DB as Database
    U->>C: Enter credentials
    C->>G: POST /auth/login
    G->>DB: Verify user + role
    DB-->>G: User record (RBAC role)
    G-->>C: Access JWT + refresh token
    C->>G: Request + Bearer JWT
    G->>G: Verify JWT · RBAC guard · Zod validate
    G-->>C: Authorized response
    Note over C,G: On expiry, POST /auth/refresh returns a new access token
```

### Order lifecycle

```mermaid
stateDiagram-v2
    [*] --> Cart
    Cart --> PendingPayment: Checkout
    PendingPayment --> Paid: Payment captured
    PendingPayment --> Failed: Payment failed
    Failed --> PendingPayment: Retry
    Paid --> SellerReview: Routed to seller
    SellerReview --> Accepted: Seller accepts
    SellerReview --> Rejected: Seller rejects
    Rejected --> Refunded
    Accepted --> Fulfilled: Shipped + AWB
    Fulfilled --> Delivered
    Delivered --> [*]
    Refunded --> [*]
```

### AI-assisted purchase journey

```mermaid
sequenceDiagram
    actor C as Customer
    participant S as Storefront
    participant A as API (RBAC)
    participant AI as AI Layer
    participant D as Data
    C->>S: Browse / ask the assistant
    S->>A: Request (JWT)
    A->>AI: Ground query on live catalog
    AI-->>A: Suggestions / answer
    A->>D: Read catalog & inventory
    D-->>A: Results
    A-->>S: Personalized, validated response
    S-->>C: Render + assistant reply
```

### Domain model (high level)

```mermaid
flowchart LR
    U[User] --> O[Order]
    U -. upgrades to .-> SE[Seller]
    SE --> P[Product]
    P --> V[Variant / Size]
    V --> ST[Stock]
    O --> OI[Order Item]
    OI --> V
    SE --> SUB[Subscription]
    P --> CMP[Campaign / Discount]
    O --> INV[Invoice]
    SE --> CO[Commission]
```

### Deployment topology

```mermaid
flowchart LR
    subgraph Edge
        CDN["CDN / edge cache"]
    end
    subgraph K8s["Kubernetes cluster"]
        ING["Ingress / load balancer"]
        WEBP["Storefront pods"]
        ADMP["Admin pods"]
        APIP["API pods"]
        WRK["Workers / scheduler"]
    end
    subgraph State["Stateful services"]
        PG[("PostgreSQL")]
        RDS[("Redis")]
        OBJ[("Object storage")]
    end
    CDN --> ING
    ING --> WEBP
    ING --> ADMP
    ING --> APIP
    APIP --> PG
    APIP --> RDS
    APIP --> OBJ
    WRK --> PG
    WRK --> RDS
```

**Shared foundations** keep every surface consistent: a common **design system**,
**typed API contracts**, shared **configuration**, and a single **data model** —
so a change to a contract is type-checked across the entire platform.

---

## 🛠️ Technology

| Layer | Stack |
|---|---|
| **Storefront** | Next.js 15 · React 19 · TypeScript · Tailwind CSS · design-system primitives |
| **Motion & UX** | Framer Motion · GSAP · Lenis · AutoAnimate |
| **Admin** | Vite · React 19 · high-performance rendering · charting |
| **API** | NestJS · TypeScript · JWT auth · role-based access control (RBAC) |
| **Data** | Prisma ORM · PostgreSQL (production) · Redis · object storage |
| **AI** | OpenAI-compatible inference · tool-calling · catalog grounding · heuristic fallback |
| **State / data** | Zustand · TanStack Query · Zod validation |
| **Documents** | Server-side PDF generation (invoices, shipping/AWB) |
| **Desktop** | Tauri (Windows & macOS) |
| **Mobile** | Expo / React Native (Android & iOS) |
| **Quality & CI** | Biome · Playwright (E2E) · Lighthouse CI · GitHub Actions |
| **Delivery** | Docker · Kubernetes |
| **Workspace** | npm workspaces monorepo · shared `ui` / `types` / `config` / `db` / `brand` packages |

---

## 🎯 Engineering principles

- **One platform, one contract.** Shared types and API contracts make the system
  type-safe end to end — from database row to UI prop.
- **Breadth-first, then depth.** A runnable, coherent slice across every surface,
  deepened phase by phase.
- **Operate without redeploying.** Flags, CMS, campaigns, and releases are
  controlled at runtime through the admin plane.
- **Graceful degradation.** External dependencies (including AI) fail safe to
  deterministic behavior.
- **Security and correctness by default.** Validated inputs, least privilege, and
  explicit authorization on every path.
- **Performance is a feature.** Motion, rendering, and data access are tuned for
  conversion and perceived speed.

---

## 🔒 Security & compliance

Security is treated as a continuous discipline, not a checkbox:

- 🔐 **Authentication & authorization** — JWT-based auth with granular,
  **role-based access control** across all surfaces.
- 🧱 **Defense in depth** — schema-validated inputs (Zod), output sanitization,
  and least-privilege access between services.
- 🔑 **Secret hygiene** — credentials and configuration are managed outside the
  codebase and are **never** published (this showcase repo contains none).
- 🛰️ **In-platform security operations** — observability and a threat-response /
  SOC console in the admin plane.
- 🧪 **Continuous hardening** — a rigorous internal **production-readiness
  program** governs the path to general availability, tracking and remediating
  security, reliability, and compliance items before launch.
- 📜 **Responsible disclosure** — see [`SECURITY.md`](./SECURITY.md).

---

## ⚡ Performance & scalability

- **Stateless, horizontally scalable API.** API pods scale out on Kubernetes
  behind a load balancer.
- **Caching & fast reads.** Redis-backed caching with indexed PostgreSQL access
  via Prisma.
- **Edge-accelerated storefront.** CDN/edge caching with Next.js rendering
  strategies (SSR/ISR) for fast first paint.
- **Conversion-tuned front end.** Motion and rendering optimized for **Core Web
  Vitals**, with **Lighthouse CI** gating regressions in the pipeline.
- **High-performance admin.** Large datasets rendered smoothly with optimized
  reconciliation and virtualized charts.

---

## 📈 Observability & reliability

- **Operational dashboards** across the platform.
- **AIOps tooling** for AI-assisted operations.
- **Security operations console** for monitoring and threat response.
- **Scheduler & automation** for recurring, reliable background jobs.
- **Disaster-recovery & resilience** hardening as part of the road to GA.

---

## 💳 Payments & markets

- **Payments.** Integrated online payments (Razorpay), plus a development mock
  payment flow, with a per-transaction platform fee and per-category commissions.
- **Currency & market.** India-first (INR) with an architecture designed to
  extend to additional currencies and markets.
- **Internationalization-ready.** Built to grow beyond a single locale.

---

## 🧪 Quality engineering

- **Static quality** — Biome for fast, consistent linting and formatting.
- **Type safety** — strict TypeScript across the monorepo, with shared types and
  Zod contracts.
- **End-to-end testing** — Playwright journeys for critical flows.
- **Performance budgets** — Lighthouse CI gating Core Web Vitals.
- **Continuous integration** — GitHub Actions across the workspace.
- **Reproducible delivery** — Docker images and Kubernetes manifests for the
  target topology.

---

## 🗺️ Roadmap

CogniBazaar is built breadth-first to a runnable platform, then deepened across
focused phases.

| Phase | Scope | Status |
|---|---|:---:|
| **0 — Foundations** | Monorepo, design system, shared contracts | ✅ |
| **1 — Core platform** | Storefront, Admin control plane, API | ✅ |
| **2 — Marketplace / B2B2C** | Seller lifecycle, orders, support | ✅ |
| **3 — Monetization** | Commissions, subscriptions, campaigns, ads | ✅ |
| **4 — AI layer** | Assistant, insights, pricing intelligence | ✅ |
| **5 — Enterprise** | Observability, SOC, invoicing, logistics docs | 🚧 |
| **6 — Desktop & Mobile** | Native Windows, macOS, Android, iOS | 🚧 |
| **7 — Hardening → GA** | Reliability, DR, production-readiness | 🚧 |
| **8 — Network effects** | Deeper AI, marketplace growth loops | 🔭 |

> ✅ shipped · 🚧 in progress · 🔭 planned

---

## 📦 Repository status

This repository is a **public showcase**. By design, it contains **only**
documentation and presentation materials:

```
CogniBazaar/  (public showcase)
├── README.md      ← you are here
├── LICENSE        ← proprietary license
└── SECURITY.md    ← responsible-disclosure policy
```

The full platform — `apps/` (web, admin, api), `packages/` (ui, db, types,
config, brand), `ai-training/`, `desktop/`, `mobile/`, `deploy/`, internal
`docs/`, and the engineering roadmap — is **private and proprietary** and is
intentionally excluded from this repository.

---

## ❓ FAQ

**Is CogniBazaar open source?**
No. It is a proprietary, commercial platform. This repository is a public
showcase; the source is private. See the [LICENSE](./LICENSE).

**Can I self-host or get the code?**
Source access is available only under a commercial agreement. Please
[get in touch](#-contact).

**Can I see a live demo?**
Yes — guided demos are available for qualified partners and customers. Reach out
via [Contact](#-contact).

**Which markets does it support?**
India-first (INR, Razorpay), with an architecture designed to extend to more
currencies, payment providers, and locales.

**How do I report a security issue?**
Please follow our [Security Policy](./SECURITY.md).

---

## 📬 Contact

CogniBazaar is an actively developed commercial platform.

For **partnerships, demos, investment, or commercial licensing**:

- 🌐 Website — _coming soon_
- 📧 Email — `cognibazaar@gmail.com`
- 🔐 Security — `cognibazaar@gmail.com` ([policy](./SECURITY.md))

> Unauthorized use of the CogniBazaar name, brand, logo, or any proprietary
> materials is prohibited — see the [LICENSE](./LICENSE).

<div align="center">

<br />

<img src="https://raw.githubusercontent.com/gugulothubhavith/CogniBazaar/a79b1bc/assets/logo.svg" alt="CogniBazaar" width="320" />

**CogniBazaar** — _The intelligent B2B2C commerce platform._

_Where commerce thinks._

© 2026 CogniBazaar. All rights reserved.

</div>
