import { URL, fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// Million.js was removed here. It ran as `million.vite({ auto: true })`, which
// opts components in without review, and on React 19 it miscompiled every
// component whose root element is an <svg>.
//
// Million wraps an optimized block in a "render scope" element: RENDER_SCOPE =
// "slot" for HTML and SVG_RENDER_SCOPE = "g" for SVG. For a component that
// *returns* an <svg> (our <LogoMark>), the wrapper is emitted in the surrounding
// HTML context — where <g> is not an SVG grouping element at all but an unknown
// HTML tag. The result was `<slot><g><svg>…` with the <g> parsed as
// HTMLUnknownElement, and React logging "The tag <g> is unrecognized in this
// browser" on every admin page. The identical component rendered correctly in
// the storefront, which does not run Million.
//
// `auto` mode made this a standing hazard rather than a one-off: any new
// SVG-rooted component would be opted in and break the same way. React 19's own
// compiler work covers this ground, so the dependency is gone rather than
// pinned behind per-file `// million-ignore` comments.
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
      // Shared workspace packages ship raw .ts/.tsx; alias them to source so
      // Vite transforms them through the normal pipeline (it skips node_modules).
      "@cognibazaar/ui": fileURLToPath(new URL("../../packages/ui/src/index.ts", import.meta.url)),
      "@cognibazaar/types": fileURLToPath(
        new URL("../../packages/types/src/index.ts", import.meta.url),
      ),
      "@cognibazaar/brand": fileURLToPath(
        new URL("../../packages/brand/index.ts", import.meta.url),
      ),
    },
  },
  server: {
    port: 4200,
    // Escape hatch for running the dev server in a container against a
    // bind-mounted host tree, where filesystem events may not cross the mount.
    // Off by default because polling a repo this size burns CPU for nothing on a
    // native host. Note that CHOKIDAR_USEPOLLING does *not* work here — that is
    // a Create React App convention; chokidar reads no environment variables of
    // its own, so the option has to be passed explicitly like this.
    watch: process.env.VITE_USE_POLLING === "true" ? { usePolling: true, interval: 300 } : undefined,
    // Storefront-parity: proxy /api to the NestJS backend in dev so the admin
    // and the browser share an origin (no CORS surprises during development).
    proxy: {
      "/api": {
        target: process.env.VITE_API_PROXY ?? "http://localhost:4000",
        changeOrigin: true,
      },
    },
  },
  build: {
    outDir: "dist",
    sourcemap: false,
    rollupOptions: {
      output: {
        // Split heavy vendors so the initial shell loads fast and charts lazy-cache.
        manualChunks: {
          react: ["react", "react-dom", "react-router-dom"],
          charts: ["recharts"],
          query: ["@tanstack/react-query"],
        },
      },
    },
  },
});
