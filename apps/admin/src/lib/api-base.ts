/**
 * The admin → API base URL, defined once.
 *
 * Split out of `api.ts` so the connectivity store can reach the API origin
 * without importing the API client, which imports the connectivity store back.
 * The cycle would technically resolve — the reference is inside a function body,
 * not at module init — but it is the kind of thing that breaks silently the
 * moment someone moves a call to the top level.
 *
 * In dev, Vite proxies "/api" → http://localhost:4000 (see vite.config.ts).
 * In prod the value is empty and the admin is same-origin behind nginx, which
 * proxies /api and /socket.io to the API service. Point VITE_API_URL at a
 * deployed API origin to override.
 */
export const BASE = (import.meta.env.VITE_API_URL ?? "").replace(/\/$/, "");

/** Origin + `/api` prefix, for callers that must build a URL themselves (blob downloads). */
export const API_BASE = `${BASE}/api`;

/**
 * Where websockets connect. **Not** the same as `BASE`.
 *
 * `BASE` collapses two different situations into `""`: "no VITE_API_URL, so use
 * the dev proxy" and "explicitly same-origin behind a reverse proxy". That is
 * fine for REST, because Vite proxies `/api` in development — but it does *not*
 * proxy `/socket.io`. Deriving the socket URL from `BASE` therefore pointed the
 * connection at the Vite dev server on :4200, which speaks no socket.io, so
 * every realtime event was silently lost and the admin still needed a manual
 * refresh.
 *
 * `??` rather than `||` is load-bearing: an explicitly empty `VITE_API_URL`
 * means same-origin and must stay empty, while an absent one means development
 * and needs the API's real port.
 */
export const SOCKET_URL = import.meta.env.VITE_API_URL ?? "http://localhost:4000";
