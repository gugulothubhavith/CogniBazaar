import { URL, fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

// Unit/component tests for the storefront. Resolves the same `@/*` paths as the
// Next.js tsconfig plus the shared workspace packages from source.
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./", import.meta.url)),
      "@cognibazaar/ui": fileURLToPath(new URL("../../packages/ui/src/index.ts", import.meta.url)),
      "@cognibazaar/brand": fileURLToPath(
        new URL("../../packages/brand/index.ts", import.meta.url),
      ),
    },
  },
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./test/setup.ts"],
    include: ["{lib,components,app}/**/*.{test,spec}.{ts,tsx}"],
  },
});
