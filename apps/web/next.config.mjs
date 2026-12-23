import { fileURLToPath } from "node:url";
// `@next/env` is CommonJS, so it has no ESM named exports — it must be imported
// as a default and destructured.
import nextEnv from "@next/env";
import { PHASE_DEVELOPMENT_SERVER } from "next/constants.js";
import createNextIntlPlugin from "next-intl/plugin";

const { loadEnvConfig } = nextEnv;

// Configuration is single-sourced from the repository-root `.env` (see
// /.env.example). Next only reads env files from the app directory by default,
// so load the root one here too — app-level files still win, and this is a
// no-op when the root file is absent.
loadEnvConfig(fileURLToPath(new URL("../../", import.meta.url)));

/**
 * next/image `remotePatterns` entries for every origin that can serve product
 * media: the object store and the API itself. Derived from env so a deployment
 * pointing at S3 or R2 needs no code change.
 *
 * @returns {{protocol: 'http'|'https', hostname: string, port?: string}[]}
 */
function mediaOrigins() {
  const candidates = [
    process.env.S3_PUBLIC_URL,
    process.env.NEXT_PUBLIC_API_URL,
    "http://localhost:4000",
    "http://localhost:9000",
  ].filter(Boolean);

  const seen = new Set();
  const patterns = [];
  for (const candidate of candidates) {
    try {
      const { protocol, hostname, port } = new URL(candidate);
      const key = `${protocol}//${hostname}:${port}`;
      if (seen.has(key)) continue;
      seen.add(key);
      patterns.push({
        protocol: protocol.replace(":", ""),
        hostname,
        ...(port ? { port } : {}),
      });
    } catch {
      // Malformed env value — skip rather than break the build.
    }
  }
  return patterns;
}

/**
 * @param {boolean} isDev — true only under `next dev`.
 * @returns {import('next').NextConfig}
 */
const makeConfig = (isDev) => ({
  reactStrictMode: true,
  // Emit a self-contained server bundle for small Docker images.
  //
  // Do not run `next build` while `next dev` is running: they share this app's
  // .next directory, and the dev server rewrites it underneath the build. That
  // shows up as `PageNotFoundError: Cannot find module for page: /_document` at
  // "Collecting page data", or as a build that exits 0 but leaves no BUILD_ID,
  // required-server-files.json or standalone/ behind. Stop the dev server first.
  //
  // Note also that a standalone build is not launched with `next start` — use
  // `node .next/standalone/apps/web/server.js`, after copying .next/static and
  // public/ next to it (the standalone bundle deliberately omits both).
  output: "standalone",
  // Monorepo root, so file tracing picks up workspace deps (cross-platform
  // path). Load-bearing for `output: "standalone"`: without it the emitted
  // bundle omits packages/, so the workspace deps are missing at runtime.
  //
  // "../.." carries no trailing separator, which is the tidier form, but do not
  // read a bug fix into it — see the note on build flakiness below.
  outputFileTracingRoot: fileURLToPath(new URL("../..", import.meta.url)),
  transpilePackages: ["@cognibazaar/brand", "@cognibazaar/ui"],
  images: {
    // Seller-uploaded media lives in object storage (S3_PUBLIC_URL) and the API
    // origin still serves the local-disk fallback. Both must be allow-listed or
    // next/image rejects the URL and the product photo silently renders as the
    // emoji placeholder — which is exactly what used to happen.
    remotePatterns: [
      { protocol: "https", hostname: "images.unsplash.com" },
      { protocol: "https", hostname: "picsum.photos" },
      { protocol: "https", hostname: "api.dicebear.com" },
      ...mediaOrigins(),
    ],
  },
  experimental: {
    optimizePackageImports: ["lucide-react", "framer-motion"],
  },
  async headers() {
    // The browser must be allowed to reach the API origin (NEXT_PUBLIC_API_URL).
    // In local dev the API is plain http on a DIFFERENT origin (e.g.
    // http://localhost:4000, or the LAN IP for phone testing) — which a
    // "https:"-only connect-src silently blocks, surfacing as "Failed to fetch".
    // We add the configured API origin (and localhost) explicitly; in production
    // NEXT_PUBLIC_API_URL is https and is already covered by "https:".
    const apiBase = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";
    let apiOrigin = "http://localhost:4000";
    try {
      apiOrigin = new URL(apiBase).origin;
    } catch {
      /* malformed env → keep localhost fallback */
    }
    const connectExtra = [apiOrigin, "http://localhost:4000"]
      .filter((v, i, a) => a.indexOf(v) === i)
      .join(" ");

    // The admin control plane frames storefront routes to preview them
    // (apps/admin/src/components/preview/page-preview.tsx). That preview could
    // never load: this file sent `frame-ancestors 'none'` plus
    // `X-Frame-Options: DENY`, so the browser blocked the iframe and rendered a
    // "refused to connect" error instead of the page.
    //
    // Naming the admin origin is the narrow fix. `X-Frame-Options` is dropped
    // rather than loosened because it cannot express an allow-list —
    // `ALLOW-FROM` was never implemented by Chrome and is gone from Firefox —
    // and `frame-ancestors` supersedes it in every browser in current use. The
    // clickjacking protection is unchanged for every origin except the admin's.
    let adminOrigin = "";
    try {
      adminOrigin = new URL(process.env.PUBLIC_ADMIN_URL || "http://localhost:4200").origin;
    } catch {
      adminOrigin = "http://localhost:4200";
    }
    const frameAncestors = ["'self'", adminOrigin].join(" ");

    // ── script-src ──
    // `'unsafe-eval'` is a development-only requirement: React Refresh compiles
    // HMR updates with eval, and without it `next dev` cannot hot-reload. A
    // production bundle never evals, so it is dropped there — that alone removes
    // the whole eval-based injection class from the deployed app.
    //
    // The switch is Next's build *phase*, not NODE_ENV. `loadEnvConfig` above
    // pulls in the repo-root .env, which sets NODE_ENV=development, so by the
    // time this runs `process.env.NODE_ENV` reads "development" even during
    // `next build` — a NODE_ENV check here silently shipped 'unsafe-eval' to
    // production. The phase is set by the CLI and cannot be overridden by env.
    //
    // `'unsafe-inline'` unfortunately has to stay. The documented alternative is
    // a per-request nonce from middleware, but this storefront serves
    // prerendered and ISR-cached HTML (product and category routes set
    // `export const revalidate`, and responses come back with
    // `x-nextjs-prerender: 1` / `x-nextjs-cache: HIT`). A nonce baked into cached
    // HTML cannot match the nonce on a later response's header, so adopting one
    // would either break every cached page or force all of them dynamic and
    // throw away the caching. Revisit if these routes ever become dynamic.
    //
    // ajax.googleapis.com serves the model-viewer custom element used by the
    // product AR/3D preview (components/product/ar-viewer.tsx). It was missing,
    // so the browser blocked the script, `<model-viewer>` never upgraded, and
    // neither its `load` nor `error` event ever fired — the viewer showed a
    // spinner for 12s and then an empty box with no error.
    const scriptSrc = [
      "script-src 'self' 'unsafe-inline'",
      isDev ? "'unsafe-eval'" : null,
      "https://checkout.razorpay.com",
      "https://ajax.googleapis.com",
    ]
      .filter(Boolean)
      .join(" ");

    const csp = [
      "default-src 'self'",
      scriptSrc,
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob: https:",
      "font-src 'self' data:",
      `connect-src 'self' https: ws: wss: ${connectExtra}`,
      "frame-src 'self' https://checkout.razorpay.com https://api.razorpay.com",
      `frame-ancestors ${frameAncestors}`,
      "object-src 'none'",
      "base-uri 'self'",
    ].join("; ");
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            // `xr-spatial-tracking=(self)` is what the product AR preview needs
            // to enter WebXR. Camera and microphone stay fully disabled: on
            // Android model-viewer hands off to Scene Viewer and on iOS to Quick
            // Look, both of which are separate apps, so the page itself never
            // needs a camera grant.
            value:
              "camera=(), microphone=(), geolocation=(), xr-spatial-tracking=(self)",
          },
          {
            key: "Strict-Transport-Security",
            value: "max-age=63072000; includeSubDomains; preload",
          },
          { key: "Content-Security-Policy", value: csp },
        ],
      },
    ];
  },
});

// Locale resolution lives in i18n/request.ts. Configured without locale-prefixed
// routing: moving every route under /[locale]/ would rewrite every existing URL
// for a storefront whose commerce is single-market.
const withNextIntl = createNextIntlPlugin("./i18n/request.ts");

// Exported as a function so Next hands us the build phase. That is the only
// reliable way to tell `next dev` from `next build` here — see the CSP comment
// above for why NODE_ENV is not trustworthy in this config.
export default (phase) => withNextIntl(makeConfig(phase === PHASE_DEVELOPMENT_SERVER));
