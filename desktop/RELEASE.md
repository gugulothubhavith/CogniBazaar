# Desktop release runbook (Tauri · macOS + Windows)

Signed, notarized CogniBazaar desktop binaries are designed to be built by a
matrix release workflow (**`.github/workflows/desktop-release.yml`**, not yet
included in this repository). macOS bundles must be built on a macOS runner and
Windows bundles on a Windows runner — you cannot notarize a `.app`/`.dmg` from
Windows or Linux.

## What's wired up

- `desktop/{mac,windows}/src-tauri/tauri.conf.json` — bundle targets
  (`dmg`/`app` and `msi`/`nsis`), updater plugin, `createUpdaterArtifacts: true`,
  macOS `hardenedRuntime` (required for notarization), Windows SHA-256 + RFC-3161
  timestamp.
- Updater endpoints point at `https://api.cognibazaar.dev/api/releases/latest/<platform>`
  (served by `apps/api` `releases` module). The `pubkey` field is a placeholder —
  see step 1.
- The release workflow signs + notarizes via `tauri-apps/tauri-action`, then
  drafts a GitHub Release including `latest.json` for the auto-updater.

## One-time setup

1. **Generate the updater signing key** and paste the public key into both
   `tauri.conf.json` files (`plugins.updater.pubkey`), replacing
   `REPLACE_WITH_TAURI_UPDATER_PUBLIC_KEY`:
   ```bash
   npm --prefix desktop/windows run tauri signer generate -- -w ~/.tauri/cognibazaar.key
   ```
   Store the **private** key + password as repo secrets
   `TAURI_SIGNING_PRIVATE_KEY` / `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`.

2. **macOS signing + notarization** — add repo secrets:
   `APPLE_CERTIFICATE` (base64 of the Developer ID Application `.p12`),
   `APPLE_CERTIFICATE_PASSWORD`, `APPLE_SIGNING_IDENTITY`,
   `APPLE_ID`, `APPLE_PASSWORD` (app-specific), `APPLE_TEAM_ID`.

3. **Windows signing** — add `WINDOWS_CERTIFICATE` (base64 of the `.pfx`) and
   `WINDOWS_CERTIFICATE_PASSWORD`. (For Azure Trusted Signing instead, replace the
   `tauri-action` signing env with a custom `signCommand` in the config.)

## Cut a release

```bash
# bump version in both tauri.conf.json + Cargo.toml, then:
git tag desktop-v1.4.2 && git push origin desktop-v1.4.2
```
The workflow builds, signs, notarizes, and drafts a GitHub Release with the
installers and `latest.json`. Publish the draft to ship the auto-update.

## Local (unsigned) build for testing

Requires the Rust toolchain (`rustup`) + platform build tools (MSVC Build Tools on
Windows, Xcode CLT on macOS):
```bash
npm ci
npm --prefix desktop/windows run build   # → src-tauri/target/release/bundle
npm --prefix desktop/mac     run build   # (macOS only)
```

## Known prerequisite — frontend bundling

`build.frontendDist` currently points at `apps/web/.next`. A Tauri bundle needs a
**static** frontend or a remote URL. Before the first production build, either:
- ship a static export (`next build` with `output: "export"` for a SSG-only build),
  pointing `frontendDist` at the export dir; **or**
- point the webview at the hosted storefront (`app.windows[].url`) and treat the
  desktop client as a secure shell. Pick per product needs; the signing pipeline
  above is independent of this choice.
