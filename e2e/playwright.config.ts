import { defineConfig, devices } from "@playwright/test";

/**
 * Cross-app E2E for CogniBazaar. Drives the real storefront (and, when running,
 * the admin) in a browser.
 *
 * Run locally:
 *   npm i                         # installs @playwright/test at the root
 *   npx playwright install        # one-time browser download
 *   npm run dev:api               # in another terminal (seeded PostgreSQL)
 *   npm run test:e2e
 *
 * The webServer block boots the storefront automatically and reuses an already
 * running dev server if you have one up.
 */
const STOREFRONT = process.env.E2E_BASE_URL ?? "http://localhost:3000";

export default defineConfig({
  testDir: "./tests",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? "github" : "list",
  use: {
    baseURL: STOREFRONT,
    trace: "on-first-retry",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: "npm run dev --workspace apps/web",
    url: STOREFRONT,
    timeout: 120_000,
    reuseExistingServer: !process.env.CI,
  },
});
