# CogniBazaar for macOS — UI Specification

Native shell around the storefront, tuned for macOS 12+ (HIG-aligned).

## Window & chrome
- 1440×900 default, 1024×640 min.
- **Overlay title bar** (`titleBarStyle: Overlay`, `hiddenTitle: true`) so the
  storefront's glass header flows under the traffic-light controls.
- Vibrancy/translucency behind the header; dark theme default.

## Storefront features (inherited)
- This is a **thin client**: the window loads the hosted storefront
  (`app.windows[].url`), so every web change ships automatically — including the
  enterprise **signed documents** (invoices/AWB labels/certificates) and the
  public **`/verify/[hash]` verification portal**. No desktop code change needed;
  PDF downloads and QR-code verification work through the loaded web app.

## Navigation
- Native **menu bar**: CogniBazaar / File / Edit / View / Window / Help, with
  ⌘K (command palette), ⌘F (search), ⌘, (preferences → account settings).
- **Dock** badge for cart count + unread notifications.
- Full-screen and Stage Manager friendly.

## Updates (admin-driven)
- On launch the updater calls `GET /api/releases/latest/mac`.
- Newer `version` → menu-bar "Update available"; `mandatory` → blocking sheet.
- Signed + notarized DMG for Gatekeeper (release pipeline).

## Notifications
- Native Notification Center for order/shipping + price-drop alerts.

## Performance budgets
- Cold start < 1.2s to first paint (WKWebView), `.dmg` < 10 MB.
