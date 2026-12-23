"use client";

import { useTranslations } from "next-intl";

/**
 * Translation access for client components.
 *
 * This module used to be a 10-key hand-rolled dictionary read from
 * localStorage, used in two files — the language switcher changed a stored
 * string and nothing re-rendered. It is now a thin shim over next-intl so the
 * existing `useT()` call sites keep working while new code uses
 * `useTranslations("namespace")` directly.
 *
 * Prefer `useTranslations` in anything new: it is namespaced, type-checked
 * against the catalogue, and supports plurals and interpolation.
 */

// From lib/locales, never from i18n/request — the latter reads next/headers.
export { LOCALES, DEFAULT_LOCALE, LOCALE_COOKIE, LANGUAGE_NAMES, isLocale } from "@/lib/locales";
export type { Locale } from "@/lib/locales";

/**
 * Flat-key translator: `t("nav.deals")`.
 *
 * Kept because several components already call it this way. Returns the key
 * itself when a message is missing, which is the same behaviour as before —
 * visible in development, harmless in production because English is merged
 * underneath every locale.
 */
export function useT() {
  const t = useTranslations();
  return (key: string): string => {
    try {
      return t(key);
    } catch {
      // next-intl throws on a missing key; the old API returned the key.
      return key;
    }
  };
}
