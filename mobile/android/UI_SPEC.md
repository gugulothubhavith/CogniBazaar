# CogniBazaar for Android — UI Specification

Expo / React Native app, Material 3-aligned, dark-first.

## Navigation (target)
- Bottom tab bar: **Home · Search · Cart · Account** (Material 3 navigation bar).
- Edge-to-edge with dynamic status/navigation bar theming.
- System back button + predictive back gesture supported.

## Screens
- **Home** *(implemented in `App.tsx`)* — branded header, live product feed from
  `GET /api/catalog/products`, pull-to-refresh, and the admin-driven update banner.
- **Search** — AI search via `GET /api/ai/search?q=` with facets; voice input
  (Android SpeechRecognizer).
- **Product** — gallery, price-history chart, AI summary (`/api/ai/summary/:id`),
  add to cart/wishlist.
- **Account** — orders + tracking, addresses, notifications, loyalty, and a
  **Document Verification** card (implemented) that checks a `CBV-…` code against
  the public `GET /api/verify/:hash` portal and shows authenticity + digital-
  signature status. Mirrors the storefront `/verify/[hash]` page. (Personal
  "My Documents" PDF downloads require the signed-in build — pending mobile auth.)

## Update channel (admin-driven)
- On launch, `GET /api/releases/latest/android` is checked against the bundled
  `app.json` version. Newer → in-app banner; `mandatory: true` → blocking sheet.
  Honors `rolloutPct` for staged rollout. Native delivery via Play Store /
  Expo EAS Update.

## Platform niceties
- Material You dynamic color (Android 12+), haptics on key actions, FCM push for
  order + price-drop alerts, App Shortcuts (Search, Orders).

## Networking
- Emulator → host API at `http://10.0.2.2:4000` (configured in `app.json` extra).
  Physical device → set `extra.apiUrl` to the host LAN IP or the deployed API.

## Performance budgets
- TTI < 2s on mid-tier devices; 60fps lists via `FlatList` windowing.
