# CogniBazaar — Desktop clients (Tauri)

Native desktop wrappers around the Next.js storefront (`apps/web`), built with
**Tauri v2** (Rust core + system WebView → tiny, secure binaries). Two bundle
targets share the same web frontend:

| Folder | Target | Bundles | Updater channel |
|--------|--------|---------|-----------------|
| `desktop/windows` | Windows 10/11 | `.msi`, `.nsis` | `GET /api/releases/latest/windows` |
| `desktop/mac` | macOS 12+ | `.app`, `.dmg` | `GET /api/releases/latest/mac` |

## How it ties into the platform

The **admin control plane → App Releases** page publishes versions per platform
(version, channel, rollout %, force-update). Each desktop client's `updater`
plugin polls its platform endpoint on launch — so **shipping a desktop update is
a no-code action an admin performs in the browser.**

## Prerequisites

- Rust toolchain (`rustup`), Node 20, and the Tauri CLI (installed via the
  folder's `package.json` devDependency).
- Windows: WebView2 (auto-installed by the bundler). macOS: Xcode CLT.

## Run

```bash
# from desktop/windows (or desktop/mac)
npm install
npm run dev      # boots apps/web on :3000 and opens the native shell
npm run build    # produces installers under src-tauri/target/release/bundle
```

> Icons (`src-tauri/icons/*`) are generated with `npm run tauri icon path/to/logo.png`
> using `packages/brand/logo-mark.svg` exported to PNG. Not committed here.

See `UI_SPEC.md` in each platform folder for the platform-tuned UX.
