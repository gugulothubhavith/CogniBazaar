<div align="center">
  <h1>📸 CogniBazaar — Platform Showcase</h1>
  <p>A visual and technical walkthrough of the 12 key interfaces across the CogniBazaar ecosystem.<br/>
  Each section includes a <b>Technical Deep Dive</b> explaining the architecture behind the UI.</p>
</div>

---

## 1 · Storefront Hero & Landing

The primary B2C storefront — built with Next.js 15 (App Router) and React 19 — opens with an immersive aurora-gradient hero, bento grids, brand marquees, and kinetic typography.

<div align="center">
  <img src="assets/showcase/01-storefront-hero.jpg" alt="Storefront Hero" width="800" />
</div>

<details>
<summary><b>🔧 Technical Deep Dive</b></summary>

- **Framework**: Next.js 15 with React Server Components and Turbopack dev.
- **Design language**: HSL CSS-variable token system · aurora gradient (`#7C3AED` → `#DB2777` → `#06B6D4`) with an 18-second infinite pan animation · glassmorphism panels (`backdrop-blur-xl bg-white/5`) · SVG `feTurbulence` grain overlay applied to `<body>`.
- **Typography**: Display font **Sora** (500–800) and body font **Inter**, loaded via `next/font/google` with `display: "swap"` and OpenType features `"ss01","cv01"`.
- **Motion stack**: Framer Motion (scroll-reveal, gestures), GSAP (timeline sequences), Lenis smooth scroll (`lerp: 0.1, smoothWheel: true`), AutoAnimate (list transitions).
- **Landing components**: `AuroraBackground`, `Hero3DBackdrop`, `Marquee`, `NumberTicker`, `Reveal`, `SpotlightCard` — all sourced from `components/landing/`.
- **CMS-driven ads**: The 8-column ad grid is dynamically populated from the `Ad` database table via `/api/cms/ads`. Admin controls ad content, gradient, placement, and sort order.
- **Stats**: `fetchStats` pulls live platform statistics from the API for the `NumberTicker` counters.
</details>

---

## 2 · Product Discovery & Recommendations

AI-driven product discovery combining content-based recommendations with semantic embedding search.

<div align="center">
  <img src="assets/showcase/02-product-discovery.jpg" alt="Product Discovery" width="800" />
</div>

<details>
<summary><b>🔧 Technical Deep Dive</b></summary>

- **Recommendations API**: `GET /api/ai/recommendations?productId=<id>&limit=6` returns ranked similar products via content-based similarity scoring in the `AiModule`.
- **Semantic search**: `EmbeddingService` uses the NVIDIA embedding API when `NVIDIA_EMBED_MODEL` is set, storing vectors in PostgreSQL via **pgvector**. Falls back to 256-dimension FNV-1a feature hashing when no GPU is available.
- **Cogni-Embed** (BGE-small-en-v1.5, GGUF Q8_0, ~130MB) replaces the lexical fallback with real semantic search — "warm clothes for a snowy hike" matches insulated jackets even without keyword overlap.
- **Client state**: Zustand stores (`cart.ts`, `wishlist.ts`) manage cart and wishlist client-side. TanStack Query handles server-state caching with `staleTime: 60s`.
</details>

---

## 3 · Intelligent Search

Instant, typo-tolerant search with multi-faceted filtering and dynamic result ranking.

<div align="center">
  <img src="assets/showcase/03-smart-search.jpg" alt="Smart Search" width="800" />
</div>

<details>
<summary><b>🔧 Technical Deep Dive</b></summary>

- **Current search**: `GET /api/ai/search?q=<query>&limit=24` — lexical ranking with facets (brand, category, price, rating, discount).
- **Catalog filters**: `GET /api/catalog/products` supports `?category=`, `?brand=` (CSV), `?q=`, `?min=`/`?max=`, `?rating=`, `?discount=`, `?sort=` (price-asc/desc, rating, newest), `?page=`, `?limit=` (capped at 60).
- **Target architecture**: Meilisearch (already in `docker-compose.yml`, profile-gated) will provide full-text, typo-tolerant, faceted search with instant autocomplete. Product changes sync via CDC/events.
- **AI search pipeline**: Query expansion (`{terms[], category}`) is model-generated, then routed to either the embedding search or Meilisearch for retrieval.
</details>

---

## 4 · Category Browsing

Deep category navigation with multi-faceted filtering, dynamic sorting, and paginated product grids.

<div align="center">
  <img src="assets/showcase/04-category-browsing.jpg" alt="Category Browsing" width="800" />
</div>

<details>
<summary><b>🔧 Technical Deep Dive</b></summary>

- **Route**: `/category/[slug]` — Next.js dynamic route with SSR.
- **Category taxonomy**: Defined in `lib/categories.ts` with slugs, names, and emojis. Each `Category` in the DB carries a `slug`, `name`, and `emoji`.
- **Product listing API**: `GET /api/catalog/categories` returns categories with product `_count`. `GET /api/catalog/products?category=<slug>` returns filtered, paginated results (default 24 items/page).
- **Database indexes**: `Product(categorySlug)` and `Product(sellerId)` indexes optimize browse queries. `Category.slug` has a unique index.
- **Discount computation**: `discountPct` is computed at read time as `(mrp - price) / mrp` — never stored, never fabricated.
</details>

---

## 5 · Product Details Page (PDP)

Rich product pages with high-resolution galleries, full price history charts, verified reviews, and real-time inventory status.

<div align="center">
  <img src="assets/showcase/05-product-details.jpg" alt="Product Details" width="800" />
</div>

<details>
<summary><b>🔧 Technical Deep Dive</b></summary>

- **Route**: `/product/[id]` — SSR with full SEO metadata.
- **API endpoint**: `GET /api/catalog/products/:idOrSlug` returns the product with `priceHistory: [{date, price}]` and `reviews: [{id, author, rating, title, body, date}]`.
- **Price history**: First-class feature powered by the `PricePoint` table — append-only time-series data indexed by `PricePoint(productId)`. The storefront renders a Recharts chart from `registeredAt` to present.
- **Price transparency promise**: "Every product carries its full price history from the day it was listed — a discount here is provable, never a marketing trick."
- **AI summary**: `GET /api/ai/summary/:productId` returns `{summary, pros[], cons[], bestFor}` — templated NLG from product attributes and review analysis.
- **AI price forecast**: `GET /api/ai/price-forecast/:productId?horizon=3` — linear regression on the `PricePoint` series, returns a buy/wait recommendation.
- **JSON fields**: `highlights` and `variants` are JSON-encoded strings in the DB, defensively decoded via `safeJson()` with `[]` fallback on parse errors.
</details>

---

## 6 · Shopping Cart

Interactive cart with instant price updates, gamification reward previews, and cross-device state synchronization.

<div align="center">
  <img src="assets/showcase/06-shopping-cart.jpg" alt="Shopping Cart" width="800" />
</div>

<details>
<summary><b>🔧 Technical Deep Dive</b></summary>

- **Client state**: Zustand store (`lib/store/cart.ts`) with `persist` middleware for local storage persistence.
- **Gamification integration**: The `GamificationModule` calculates potential loyalty token rewards based on cart value — displayed as dynamic incentive tiers.
- **Money representation**: All prices are **integers** (minor units / whole rupees). `discountPct` is computed, never stored.
- **Order creation**: `POST /api/orders` accepts `{items: [{productId, qty}], addressId}`. JWT-authenticated — acts on the current user (`@CurrentUser("sub")`).
</details>

---

## 7 · Secure Checkout

Multi-step checkout flow with tokenized payment processing and real-time fraud scoring.

<div align="center">
  <img src="assets/showcase/07-secure-checkout.jpg" alt="Secure Checkout" width="800" />
</div>

<details>
<summary><b>🔧 Technical Deep Dive</b></summary>

- **PaymentsModule**: Handles payment gateway integration with tokenized PAN data — sensitive card numbers never touch the PostgreSQL database.
- **Fraud detection**: `ThreatModule` performs synchronous heuristic checks during checkout — analyzing IP velocity, geolocation consistency, and behavioral anomalies.
- **Order denormalization**: `OrderItem` copies `title`, `emoji`, and `price` at purchase time. Historical orders remain stable even if the product listing changes later.
- **Invoice generation**: `InvoicesModule` produces GST-compliant invoices with AWB tracking — available only after delivery (the AI assistant is trained to explain *when* it unlocks rather than implying it's missing).
- **Seller verification**: All sellers are KYC-verified (GSTIN + PAN) via `SellersModule` before any listing goes live.
</details>

---

## 8 · Customer Dashboard

Personalized portal for order tracking, address management, wishlist, reviews, notifications, and account settings.

<div align="center">
  <img src="assets/showcase/08-user-dashboard.jpg" alt="Customer Dashboard" width="800" />
</div>

<details>
<summary><b>🔧 Technical Deep Dive</b></summary>

- **Route structure**: `/account/` with sub-routes for orders, wishlist, addresses, profile, cards, devices, notifications, privacy, language, activity, reviews, questions, and feedback.
- **Order API**: `GET /api/orders` returns the caller's orders (scoped by JWT). `GET /api/orders/:id` returns a single order with line items.
- **Order lifecycle**: Status transitions: `placed → packed → shipped → out_for_delivery → delivered → cancelled`. Each `Order` has optional `trackingId` and `courier` fields.
- **AI customer support**: The `SupportModule` integrates with Cogni-Chat for AI-triaged ticket routing. The AI assistant is **read-only** — it explains how to cancel, return, or refund, and can check eligibility, but never executes state-changing actions without explicit user confirmation.
- **Address management**: `AddressesModule` provides CRUD with one `isDefault` address per user.
</details>

---

## 9 · B2B Seller Portal

Dedicated vendor portal for product management, order fulfillment, analytics, and payout tracking.

<div align="center">
  <img src="assets/showcase/09-seller-portal.jpg" alt="Seller Portal" width="800" />
</div>

<details>
<summary><b>🔧 Technical Deep Dive</b></summary>

- **Route structure**: `/seller/` route group within `apps/web` — dashboard, products, orders, analytics, payouts.
- **Seller data model**: `Seller` has a 1:1 relationship with `User` (`userId @unique`). Carries `slug`, `categorySlug`, `rating`, `gstin`. A user *may* be a seller.
- **AI seller tools** (4 tools): Seller-scoped AI capabilities include own product analytics, inventory alerts, performance scoring, and payout queries. Ownership scoping rewrites every query to filter by the seller's own ID.
- **RBAC enforcement**: Seller routes are protected by `RolesGuard` requiring the `seller` role. The JWT payload carries `sub`/`role`/`email` — role is always checked from the verified token.
- **Catalog API**: `GET /api/catalog/sellers` returns sellers with product `_count`. Each product references its `sellerId` with a database index.
</details>

---

## 10 · Admin Analytics & Control Plane

The centralized control plane for platform oversight — real-time dashboards, user management, CMS, feature flags, and app release management.

<div align="center">
  <img src="assets/showcase/10-admin-analytics.jpg" alt="Admin Analytics" width="800" />
</div>

<details>
<summary><b>🔧 Technical Deep Dive</b></summary>

- **App**: `apps/admin` — Vite 6 + React 19 + Million.js (`auto` mode for fast re-renders of large tables/charts) + React Router 7.
- **Live API integration**: Unlike the storefront, the admin calls the **live API** via a typed `fetch` client (`src/lib/api.ts`) with Bearer JWT authentication. The Vite dev server proxies `/api` → `:4000`.
- **Pages**: Login, dashboard (Recharts analytics), ads (8-column grid), feature flags, releases, products, categories, sellers, users, not-found.
- **CMS endpoints**: `POST/PATCH/DELETE /api/cms/ads` and `/api/cms/flags` — all gated by `@Roles("admin")`. Public reads for the storefront.
- **Feature flags**: Remote-config toggles (`key` unique, `enabled`, `description`) via `FeatureFlag` model. Admin can toggle features without deployment.
- **App Releases**: Per-platform (`windows`/`mac`/`android`/`ios`) with `channel` (stable/beta), `mandatory` flag, and `rolloutPct` (0–100) for staged rollouts.
- **Real-time updates**: `EntityChangeInterceptor` broadcasts mutations over WebSocket — open admin sessions auto-invalidate caches instead of showing stale data.
- **Analytics OLAP**: ClickHouse (profile-gated in Docker Compose) provides columnar aggregation for millions of analytics events without competing with transactional PostgreSQL traffic.
- **Executive module**: `ExecutiveModule` powers the dashboard with real-time GMV, error rates, and active user metrics.
</details>

---

## 11 · Inventory & SKU Management

Tools for managing products, stock levels, and fulfillment across the marketplace.

<div align="center">
  <img src="assets/showcase/11-inventory-management.jpg" alt="Inventory Management" width="800" />
</div>

<details>
<summary><b>🔧 Technical Deep Dive</b></summary>

- **Product data model**: `Product` carries `stock` (integer), `inStock` (boolean), `price`, `mrp`, `rating`, `ratingCount`, `highlights` (JSON string[]), `variants` (JSON Variant[]).
- **Catalog service**: Handles filtered/sorted/paginated product queries with computed `discountPct` and defensive JSON parsing.
- **Admin product management**: Admin can view, create, update, and manage all products via the control plane. Bulk operations are processed through background BullMQ workers.
- **Price integrity**: Money fields (`price`, `mrp`, `Order.total`, `OrderItem.price`) are integers throughout — no floating-point arithmetic anywhere in the commerce pipeline.
- **Database indexes**: `Product(categorySlug)` and `Product(sellerId)` optimize the most common query patterns.
</details>

---

## 12 · Omnichannel & Mobile Responsive

The platform extends beyond web — native desktop apps via Tauri (Rust) and mobile apps via Expo (React Native), all consuming the same API.

<div align="center">
  <img src="assets/showcase/12-mobile-responsive.jpg" alt="Mobile Responsive" width="800" />
</div>

<details>
<summary><b>🔧 Technical Deep Dive</b></summary>

- **Desktop (Tauri)**: `desktop/mac/` and `desktop/windows/` — Rust + WebView native clients with real `tauri.conf.json`, `Cargo.toml`, `build.rs`, and `src/main.rs`. Per-platform `UI_SPEC.md` defines the native experience.
- **Mobile (Expo)**: `mobile/android/` and `mobile/ios/` — React Native apps with working `App.tsx`, `app.json`, and per-platform `UI_SPEC.md`. The app displays a live update banner by checking `GET /api/releases/latest/<platform>`.
- **Update mechanism**: Admin publishes releases via `POST /api/releases` with `platform`, `version`, `channel`, `mandatory`, and `rolloutPct`. Clients query the latest version and enforce mandatory updates.
- **Shared design tokens**: `packages/brand/tokens.ts` and `packages/config/tailwind-preset.cjs` ensure visual consistency across all four platforms.
- **Web responsiveness**: The Next.js storefront is built mobile-first with Tailwind responsive utilities. Dark-first theming via `next-themes` with system preference detection.
</details>

---

<div align="center">
  <sub>For the full system architecture, see the <a href="README.md"><b>README</b></a>. For security details, see <a href="SECURITY.md"><b>SECURITY.md</b></a>.</sub>
</div>
