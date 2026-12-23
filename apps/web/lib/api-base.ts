/**
 * The single definition of the storefront → API base URL.
 *
 * Lives in its own module (rather than in `lib/api.ts`) so that Server
 * Components can import the origin without pulling the session/token helpers —
 * and their `localStorage` access — into the server bundle.
 *
 * Override with NEXT_PUBLIC_API_URL. That value is inlined into the browser
 * bundle at build time, so it must be reachable from the *visitor's* device:
 * when testing from a phone on the LAN, set it to the dev machine's IPv4
 * address, because "localhost" on a phone means the phone itself.
 */
export const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

/**
 * The base URL for fetches that run *on the server*.
 *
 * These are two different addresses whenever the storefront and the API are not
 * in the same network namespace — which is exactly the case under Docker
 * Compose. `NEXT_PUBLIC_API_URL` has to be what a browser can reach
 * (`http://localhost:4000`, published from the host), but inside the web
 * container that address is the web container itself, so a server-side fetch to
 * it is refused.
 *
 * The failure was invisible: `getCompany()` catches and returns
 * `COMPANY_FALLBACK`, so the containerised storefront rendered placeholder
 * entity details in the footer and on every legal page while looking fine.
 *
 * `API_INTERNAL_URL` is not `NEXT_PUBLIC_`, so it is read at runtime and never
 * reaches the browser bundle. Compose sets it to `http://api:4000`; unset, this
 * is exactly the previous behaviour.
 */
export function serverApiBase(): string {
  return process.env.API_INTERNAL_URL || API;
}

/** The API's origin only (scheme + host + port), e.g. for image host allow-lists. */
export function apiOrigin(): string {
  try {
    return new URL(API).origin;
  } catch {
    return "http://localhost:4000";
  }
}
