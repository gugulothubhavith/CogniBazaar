# CogniBazaar for iOS — UI Specification

Expo / React Native app, Apple HIG-aligned, dark-first.

## Navigation (target)
- Bottom **tab bar**: Home · Search · Cart · Account (SF Symbols icons).
- Large titles, swipe-back gesture, sheet-style modals.
- Dynamic Type + Safe Area aware.

## Screens
- **Home** *(implemented in `App.tsx`)* — branded header, live product feed from
  `GET /api/catalog/products`, pull-to-refresh, and the admin-driven update banner.
- **Search** — AI search via `GET /api/ai/search?q=` with facets; dictation via
  iOS Speech framework.
- **Product** — gallery, price-history chart, AI summary (`/api/ai/summary/:id`).
- **Account** — orders + tracking, Apple Wallet passes, loyalty, and a
  **Document Verification** card (implemented) that checks a `CBV-…` code against
  the public `GET /api/verify/:hash` portal and shows authenticity + digital-
  signature status. Mirrors the storefront `/verify/[hash]` page. (Personal
  "My Documents" PDF downloads require the signed-in build — pending mobile auth.)

## Update channel (admin-driven)
- On launch, `GET /api/releases/latest/ios` is checked against the bundled
  `app.json` version. Newer → in-app banner; `mandatory: true` → blocking sheet.
  Native delivery via App Store / Expo EAS Update; honors `rolloutPct`.

## Platform niceties
- Haptics (Core Haptics), Live Activities for order tracking, APNs push for
  order + price-drop alerts, Handoff + Spotlight for products, Sign in with Apple.

## Networking
- Simulator → host API at `http://localhost:4000` (configured in `app.json` extra).
  Physical device → set `extra.apiUrl` to the host LAN IP or the deployed API.
  Note: production requires ATS (HTTPS) — use the deployed `https://` API.

## Performance budgets
- TTI < 1.8s; 120Hz ProMotion-smooth scrolling via `FlatList` windowing.
