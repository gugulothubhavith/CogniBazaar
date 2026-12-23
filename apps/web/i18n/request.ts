import { cookies, headers } from "next/headers";
import { getRequestConfig } from "next-intl/server";
// Constants live in lib/locales.ts, which imports nothing server-only — this
// file reads next/headers, so anything re-exporting from here would drag a
// server module into the client bundle.
import { DEFAULT_LOCALE, LOCALE_COOKIE, type Locale, fromAcceptLanguage, isLocale } from "@/lib/locales";

export { LOCALES, DEFAULT_LOCALE, LOCALE_COOKIE, isLocale, fromAcceptLanguage } from "@/lib/locales";
export type { Locale } from "@/lib/locales";


/**
 * Server-side locale resolution.
 *
 * Deliberately configured *without* locale-prefixed routing. Moving every route
 * under `/[locale]/` would rewrite every existing URL — breaking inbound links,
 * shared carts and search rankings — for a storefront whose commerce is
 * single-market. The locale comes from the visitor instead, in this order:
 *
 *   1. the `cb_locale` cookie, written when they pick a language;
 *   2. their `Accept-Language` header, for a first visit;
 *   3. English.
 *
 * The signed-in user's saved preference is applied on top by the client
 * provider, because it lives behind an authenticated API call.
 */

export default getRequestConfig(async () => {
  const cookieStore = await cookies();
  const stored = cookieStore.get(LOCALE_COOKIE)?.value;

  let locale: Locale = DEFAULT_LOCALE;
  if (isLocale(stored)) {
    locale = stored;
  } else {
    const headerList = await headers();
    locale = fromAcceptLanguage(headerList.get("accept-language")) ?? DEFAULT_LOCALE;
  }

  // English is merged underneath every locale so a key missing from a partial
  // translation renders the English string rather than the raw key path —
  // "cart.checkout" on a button is worse than the wrong language.
  const en = (await import("../messages/en.json")).default;
  const messages =
    locale === DEFAULT_LOCALE ? en : deepMerge(en, (await import(`../messages/${locale}.json`)).default);

  return { locale, messages };
});

type Nested = { [key: string]: string | Nested };

/** Overlay `override` on `base`, keeping any branch `override` does not define. */
function deepMerge(base: Nested, override: Nested): Nested {
  const out: Nested = { ...base };
  for (const [key, value] of Object.entries(override)) {
    const existing = out[key];
    out[key] =
      typeof value === "object" && typeof existing === "object"
        ? deepMerge(existing, value)
        : value;
  }
  return out;
}
