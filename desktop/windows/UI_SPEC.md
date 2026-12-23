# CogniBazaar for Windows — UI Specification

Native shell around the storefront, tuned for Windows 10/11 (Fluent-aligned).

## Window & chrome
- 1440×900 default, 1024×640 min; standard Windows title bar + controls (`decorations: true`).
- Dark theme by default; respects the OS accent color for focus rings.
- Mica/acrylic backdrop behind the app header where supported (Win 11).

## Storefront features (inherited)
- This is a **thin client**: the window loads the hosted storefront
  (`app.windows[].url`), so every web change ships automatically — including the
  enterprise **signed documents** (invoices/AWB labels/certificates) and the
  public **`/verify/[hash]` verification portal**. No desktop code change needed;
  PDF downloads and QR-code verification work through the loaded web app.

## Navigation
- Storefront is the canvas. Native additions:
  - **System tray** icon with quick actions: Open, Orders, Deals, Quit.
  - **Jump List** (taskbar right-click): Search, Cart, Orders.
  - Global shortcut `Ctrl+K` → command palette (reuses the web app's ⌘K).

## Updates (admin-driven)
- On launch the updater calls `GET /api/releases/latest/windows`.
- If a newer `version` exists: non-blocking toast → "Update available". If the
  release is `mandatory: true`, show a blocking modal gated until update.
- `rolloutPct` is honored client-side (staged rollout).

## Notifications
- Native Windows toast notifications for order status + price-drop alerts
  (mirrors the storefront notification settings).

## Offline
- Cached shell + "You're offline" banner; queued actions retried on reconnect.

## Performance budgets
- Cold start < 1.5s to first paint (WebView2 warm), installer < 12 MB.
