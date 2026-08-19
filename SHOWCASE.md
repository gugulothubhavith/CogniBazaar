<div align="center">
  <h1>📸 Enterprise Platform Showcase</h1>
  <p>A comprehensive visual and technical walkthrough of the CogniBazaar Ecosystem.</p>
</div>

---

## 1. AI-Driven Customer Storefront

The primary B2C storefront is designed for maximum conversion, achieving sub-second LCPs through Next.js 15 React Server Components and Edge Caching.

<div align="center">
  <img src="assets/showcase/01-storefront-hero.jpg" alt="Storefront Hero Section" width="800" />
</div>

<details>
<summary><b>🛠️ Technical Deep Dive</b> (Click to expand)</summary>

The storefront leverages a monolithic frontend approach with isolated micro-frontends. The hero section dynamically personalizes content using real-time Redis data based on the user's past browsing velocity and geospatial location.
</details>

---

## 2. Semantic Product Discovery & Recommendations

Moving beyond basic keyword search, our NestJS API communicates with a highly optimized Inference Service to provide intent-based recommendations.

<div align="center">
  <img src="assets/showcase/02-product-discovery.jpg" alt="Product Discovery" width="800" />
</div>

<details>
<summary><b>🛠️ Technical Deep Dive</b> (Click to expand)</summary>

When a user browses, their behavior stream is processed by our `AIOps` module. We utilize QLoRA fine-tuned models to generate product embeddings, performing cosine similarity searches in our Vector DB to suggest products that mathematically match the user's current intent vector.
</details>

---

## 3. Intelligent Search Interface

Instant, typo-tolerant search that guarantees relevant results in under 50 milliseconds.

<div align="center">
  <img src="assets/showcase/03-smart-search.jpg" alt="Smart Search" width="800" />
</div>

<details>
<summary><b>🛠️ Technical Deep Dive</b> (Click to expand)</summary>

Search queries are debounced on the client and sent to a dedicated Rust-based search microservice. It utilizes inverted indices combined with semantic fallback, ensuring high recall and precision even with complex query strings.
</details>

---

## 4. Multi-Faceted Category Browsing

A fluid browsing experience that allows users to drill down into millions of SKUs without page reloads.

<div align="center">
  <img src="assets/showcase/04-category-browsing.jpg" alt="Category Browsing" width="800" />
</div>

<details>
<summary><b>🛠️ Technical Deep Dive</b> (Click to expand)</summary>

Powered by PostgreSQL materialized views and Redis caching, facet counts are calculated asynchronously. The UI reacts instantly using optimistic updates while the Next.js router pre-fetches the subsequent data chunks.
</details>

---

## 5. High-Fidelity Product Details (PDP)

Comprehensive product pages featuring real-time inventory polling and high-resolution media managed by MinIO.

<div align="center">
  <img src="assets/showcase/05-product-details.jpg" alt="Product Details" width="800" />
</div>

<details>
<summary><b>🛠️ Technical Deep Dive</b> (Click to expand)</summary>

The PDP utilizes WebSockets to listen for inventory changes in real-time. If another user purchases the last item, the UI updates instantly to prevent overselling. Images are served via MinIO and dynamically resized on the fly using our Edge CDNs.
</details>

---

## 6. Frictionless Shopping Cart

An interactive cart that updates prices, calculates taxes, and applies gamification logic instantly.

<div align="center">
  <img src="assets/showcase/06-shopping-cart.jpg" alt="Shopping Cart" width="800" />
</div>

<details>
<summary><b>🛠️ Technical Deep Dive</b> (Click to expand)</summary>

Cart state is heavily synchronized across devices using Redis. The `Gamification Engine` injects potential loyalty rewards into the cart state, incentivizing the user to increase their order value to hit dynamic threshold tiers.
</details>

---

## 7. Secure Omnichannel Checkout

A multi-step checkout flow heavily fortified against fraud and Man-In-The-Middle attacks.

<div align="center">
  <img src="assets/showcase/07-secure-checkout.jpg" alt="Secure Checkout" width="800" />
</div>

<details>
<summary><b>🛠️ Technical Deep Dive</b> (Click to expand)</summary>

During checkout, the `Fraud Detection` module performs a synchronous heuristic check. Payment processing is completely tokenized; sensitive PAN data never touches our PostgreSQL databases, adhering strictly to PCI-DSS Level 1 compliance.
</details>

---

## 8. Customer Management Dashboard

A personalized portal where B2C buyers manage their history, track live orders, and resolve disputes.

<div align="center">
  <img src="assets/showcase/08-user-dashboard.jpg" alt="Customer Dashboard" width="800" />
</div>

<details>
<summary><b>🛠️ Technical Deep Dive</b> (Click to expand)</summary>

Order tracking utilizes server-sent events (SSE) to push logistics updates. The dispute resolution center integrates with our internal AI chatbots to instantly triage customer support tickets before assigning human agents.
</details>

---

## 9. Advanced B2B Seller Portal

A dedicated React SPA (Single Page Application) for wholesale vendors to control their marketplace presence.

<div align="center">
  <img src="assets/showcase/09-seller-portal.jpg" alt="Seller Portal" width="800" />
</div>

<details>
<summary><b>🛠️ Technical Deep Dive</b> (Click to expand)</summary>

Sellers can upload bulk CSVs of SKUs, which are parsed via background BullMQ workers. The portal is heavily protected by RBAC (Role-Based Access Control) to ensure vendors can only access their specific multi-tenant data silos within the shared Postgres database.
</details>

---

## 10. Executive Admin Control Plane

The centralized nervous system for Super-Admins to oversee global platform health, sales velocity, and anomaly detection.

<div align="center">
  <img src="assets/showcase/10-admin-analytics.jpg" alt="Admin Analytics" width="800" />
</div>

<details>
<summary><b>🛠️ Technical Deep Dive</b> (Click to expand)</summary>

This dashboard consumes data from the `Executive Dashboard & AIOps` module. High-frequency time-series data is aggregated in real-time, providing instant visualization of GMV (Gross Merchandise Value), error rates across Kubernetes pods, and live active users.
</details>

---

## 11. Global Inventory & Fulfillment Routing

A logistical powerhouse for managing stock across disparate physical locations and optimizing delivery paths.

<div align="center">
  <img src="assets/showcase/11-inventory-management.jpg" alt="Inventory Management" width="800" />
</div>

<details>
<summary><b>🛠️ Technical Deep Dive</b> (Click to expand)</summary>

When an order is placed, the `Order & Inventory Routing` module uses geospatial algorithms to calculate the most cost-effective fulfillment center. It automatically splits multi-vendor carts into distinct fulfillment operations while preserving a unified invoice.
</details>

---

## 12. Uncompromised Mobile Responsiveness

Whether accessed via the web on a smartphone, or natively via our React Native iOS/Android apps, the experience is fluid and native.

<div align="center">
  <img src="assets/showcase/12-mobile-responsive.jpg" alt="Mobile Responsiveness" width="800" />
</div>

<details>
<summary><b>🛠️ Technical Deep Dive</b> (Click to expand)</summary>

Our `packages/ui` library utilizes a unified design token system. This ensures that a button rendered on the Next.js web application looks and feels identical to the equivalent component rendered in the Expo React Native application, radically accelerating cross-platform feature deployment.
</details>

---
<div align="center">
  <em>For architectural details, please refer to the <a href="README.md">README</a>.</em>
</div>
