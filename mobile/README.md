# CogniBazaar — Mobile apps (Expo / React Native)

Native iOS + Android apps built with **Expo** (React Native 0.76, React 19),
consuming the same CogniBazaar API as the storefront and admin.

| Folder | Platform | API host (dev) | Release channel |
|--------|----------|----------------|-----------------|
| `mobile/android` | Android (Material 3) | `http://10.0.2.2:4000` | `GET /api/releases/latest/android` |
| `mobile/ios` | iOS (HIG) | `http://localhost:4000` | `GET /api/releases/latest/ios` |

Each folder is a standalone Expo app with a platform-tuned `app.json`, a working
`App.tsx` (live product feed + the **admin-managed update banner**), and a
`UI_SPEC.md` describing the full target UX.

## How it ties into the platform

The **admin → App Releases** page publishes per-platform versions. On launch each
app compares its bundled version to `GET /api/releases/latest/<platform>` and
surfaces an update banner (blocking when `mandatory`). Native binaries ship via
the stores / **Expo EAS Update**.

## Run

```bash
# 1) API running + seeded (from repo root)
npm run dev:api

# 2) the app (from mobile/android or mobile/ios)
npm install
npm start          # press 'a' for Android emulator / 'i' for iOS simulator
```

> Physical devices: set `expo.extra.apiUrl` in `app.json` to your host LAN IP
> (e.g. `http://192.168.1.20:4000`) or the deployed API. iOS production requires
> an HTTPS API (App Transport Security).
