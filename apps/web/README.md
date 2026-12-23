# CogniBazaar — Web Storefront & Seller Portal

The customer-facing marketplace storefront and seller hub, built with **Next.js 15** (App Router, Turbopack), **React 19**, **Tailwind CSS**, **Zustand**, **TanStack Query**, and **next-intl** (6 locales: `en`, `hi`, `bn`, `mr`, `ta`, `te`).

## Key Surfaces (`59` pages)

- **Storefront:** Hero & CMS-driven ad/banner rails, categories, collections, deals, flash sales, new arrivals, product details with price-history chart & 3D viewer, cart, checkout, brand directory, legal policies, and document verification (`/verify/[hash]`).
- **Customer Account (`/account/*`):** Profile, orders, tracking, returns, wishlist, addresses, reviews, complaints, devices, security, privacy, notifications, language, feedback, and bug reports.
- **Seller Portal (`/seller/*`):** Dashboard, products editor, stock manager, orders, returns, payouts, analytics, subscriptions, complaints, messages, devices, and settings.
- **AI Assistant:** Conversational assistant widget connected to `apps/api` (`/api/ai/*`).

## Run

From the repository root:

```bash
# Ensure Docker services and API are running first (see SETUP.md)
npm run dev:api   # → http://localhost:4000
npm run dev       # → http://localhost:3000
```

Set `NEXT_PUBLIC_API_URL` in the root `.env` (defaults to `http://localhost:4000`). Never place secrets behind `NEXT_PUBLIC_*` variables.

## Checks & Build

```bash
npm run typecheck --workspace @cognibazaar/web
npm test --workspace @cognibazaar/web
npm run build --workspace @cognibazaar/web
```
