import type { Request, Response } from "express";

/**
 * The refresh token as an httpOnly cookie.
 *
 * Why: the storefront and admin used to keep BOTH tokens in `localStorage`,
 * which is readable by any script on the page. The access token is a 15-minute
 * problem; the refresh token is a 7-day one, and because refresh rotates, a
 * stolen one can be renewed indefinitely — one XSS became permanent account
 * access. An httpOnly cookie is not reachable from JavaScript at all, so the
 * long-lived credential is out of reach even on a page that has been injected.
 *
 * CSRF: the API is otherwise a stateless Bearer API, and this is the only
 * ambient credential in the system. It is deliberately scoped as narrowly as
 * possible — `SameSite=Lax` plus `path=/api/auth` means it is attached to
 * exactly one endpoint (`POST /api/auth/refresh`) and never on a cross-site
 * request. A forged cross-site refresh therefore cannot happen, and even if it
 * could, the response is a JSON body the attacker's page cannot read.
 *
 * Deployment assumption: the storefront and the API share a registrable domain
 * (shop.example.com + api.example.com), so Lax treats them as same-site. Set
 * COOKIE_DOMAIN to the parent (".example.com") in that setup. On localhost no
 * domain is needed because cookies ignore the port, so :3000 and :4000 already
 * share a cookie jar.
 */
export const REFRESH_COOKIE = "cb_refresh";

/** Only ever attached to the refresh endpoint. */
const COOKIE_PATH = "/api/auth";

function cookieOptions(maxAgeMs: number) {
  const domain = process.env.COOKIE_DOMAIN?.trim();
  return {
    httpOnly: true,
    // `secure` would make the cookie undeliverable over plain http, which is
    // what local development uses; production is https and must set it.
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: COOKIE_PATH,
    maxAge: maxAgeMs,
    ...(domain ? { domain } : {}),
  };
}

export function setRefreshCookie(res: Response, token: string, maxAgeMs: number): void {
  res.cookie(REFRESH_COOKIE, token, cookieOptions(maxAgeMs));
}

export function clearRefreshCookie(res: Response): void {
  // clearCookie only matches when path/domain match the ones used to set it.
  res.clearCookie(REFRESH_COOKIE, { ...cookieOptions(0), maxAge: undefined });
}

/**
 * Read the refresh cookie off the raw header.
 *
 * Parsed by hand rather than via cookie-parser: this is the only cookie the API
 * has, and main.ts documents the decision not to add cookie middleware for a
 * Bearer-token API. Adding it would also populate `req.cookies` everywhere and
 * invite exactly the ambient-credential patterns this design avoids.
 */
export function readRefreshCookie(req: Request): string | undefined {
  const header = req.headers.cookie;
  if (!header) return undefined;
  for (const part of header.split(";")) {
    const eq = part.indexOf("=");
    if (eq === -1) continue;
    if (part.slice(0, eq).trim() !== REFRESH_COOKIE) continue;
    const raw = part.slice(eq + 1).trim();
    try {
      return decodeURIComponent(raw);
    } catch {
      return raw;
    }
  }
  return undefined;
}
