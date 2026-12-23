/**
 * Locale constants and pure helpers.
 *
 * Deliberately free of any server import. `i18n/request.ts` reads `next/headers`,
 * so anything re-exporting from it drags a server-only module into the client
 * bundle and the build fails — these live here instead, and both the server
 * config and the client shim import from this file.
 */

export const LOCALES = ["en", "hi", "ta", "te", "bn", "mr"] as const;
export type Locale = (typeof LOCALES)[number];

export const DEFAULT_LOCALE: Locale = "en";

/** Cookie the language picker writes and the server reads on the next request. */
export const LOCALE_COOKIE = "cb_locale";

export function isLocale(value: string | undefined | null): value is Locale {
  return LOCALES.includes(value as Locale);
}

/** First supported locale in an `Accept-Language` header, ignoring the region. */
export function fromAcceptLanguage(header: string | null): Locale | null {
  if (!header) return null;
  for (const part of header.split(",")) {
    const tag = part.split(";")[0]?.trim().toLowerCase();
    const base = tag?.split("-")[0];
    if (isLocale(base)) return base;
  }
  return null;
}

/** Language names in their own script — never translated. */
export const LANGUAGE_NAMES: Record<Locale, { native: string; english: string }> = {
  en: { native: "English", english: "English" },
  hi: { native: "हिन्दी", english: "Hindi" },
  ta: { native: "தமிழ்", english: "Tamil" },
  te: { native: "తెలుగు", english: "Telugu" },
  bn: { native: "বাংলা", english: "Bengali" },
  mr: { native: "मराठी", english: "Marathi" },
};
