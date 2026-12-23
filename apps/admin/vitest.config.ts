import { URL, fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

// Vitest config kept separate from vite.config.ts so the test run skips the
// Million.js compiler (it optimizes production rendering, not unit tests) while
// still resolving the shared workspace packages from source.
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
      "@cognibazaar/ui": fileURLToPath(new URL("../../packages/ui/src/index.ts", import.meta.url)),
      "@cognibazaar/types": fileURLToPath(
        new URL("../../packages/types/src/index.ts", import.meta.url),
      ),
      "@cognibazaar/brand": fileURLToPath(
        new URL("../../packages/brand/index.ts", import.meta.url),
      ),
    },
  },
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./test/setup.ts"],
    include: ["src/**/*.{test,spec}.{ts,tsx}"],
  },
});
