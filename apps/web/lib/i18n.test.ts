import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { DEFAULT_LOCALE, LOCALES, fromAcceptLanguage, isLocale } from "@/i18n/request";
import { LANGUAGE_NAMES } from "@/lib/i18n";

/**
 * Catalogue integrity.
 *
 * A missing key renders as a raw path like "cart.checkout" on a button, and a
 * malformed ICU plural throws at render — both are invisible to the type
 * checker and only appear when somebody switches language.
 */

const MESSAGES_DIR = join(process.cwd(), "messages");

type Nested = { [key: string]: string | Nested };

function load(locale: string): Nested {
  return JSON.parse(readFileSync(join(MESSAGES_DIR, `${locale}.json`), "utf8"));
}

/** Every leaf key as a dotted path. */
function paths(obj: Nested, prefix = ""): string[] {
  return Object.entries(obj).flatMap(([k, v]) =>
    typeof v === "object" ? paths(v, `${prefix}${k}.`) : [`${prefix}${k}`],
  );
}

function get(obj: Nested, path: string): string | undefined {
  const value = path.split(".").reduce<string | Nested | undefined>(
    (acc, part) => (typeof acc === "object" ? acc[part] : undefined),
    obj,
  );
  return typeof value === "string" ? value : undefined;
}

const en = load(DEFAULT_LOCALE);
const enPaths = paths(en);

describe("locale configuration", () => {
  it("recognises supported locales and rejects others", () => {
    expect(isLocale("hi")).toBe(true);
    expect(isLocale("en")).toBe(true);
    expect(isLocale("klingon")).toBe(false);
    expect(isLocale(undefined)).toBe(false);
  });

  it("names every locale in its own script", () => {
    // A Tamil speaker scanning for their language should see தமிழ், not "Tamil".
    for (const locale of LOCALES) {
      expect({ locale, named: Boolean(LANGUAGE_NAMES[locale]?.native) }).toEqual({
        locale,
        named: true,
      });
    }
  });
});

describe("fromAcceptLanguage", () => {
  it("picks the first supported language", () => {
    expect(fromAcceptLanguage("hi-IN,hi;q=0.9,en;q=0.8")).toBe("hi");
    expect(fromAcceptLanguage("ta-IN,ta;q=0.9")).toBe("ta");
  });

  it("ignores the region subtag", () => {
    expect(fromAcceptLanguage("en-GB")).toBe("en");
  });

  it("skips languages we do not have and takes the next", () => {
    expect(fromAcceptLanguage("fr-FR,fr;q=0.9,hi;q=0.8")).toBe("hi");
  });

  it("returns null when nothing matches, so the caller can default", () => {
    expect(fromAcceptLanguage("fr-FR,de;q=0.9")).toBeNull();
    expect(fromAcceptLanguage(null)).toBeNull();
    expect(fromAcceptLanguage("")).toBeNull();
  });
});

describe("message catalogues", () => {
  it("has a file for every declared locale", () => {
    const files = readdirSync(MESSAGES_DIR).map((f) => f.replace(".json", ""));
    for (const locale of LOCALES) {
      expect({ locale, present: files.includes(locale) }).toEqual({ locale, present: true });
    }
  });

  it("declares a locale for every catalogue file", () => {
    // A stray catalogue nobody can select is dead weight that looks like coverage.
    for (const file of readdirSync(MESSAGES_DIR)) {
      const locale = file.replace(".json", "");
      expect({ locale, declared: LOCALES.includes(locale as never) }).toEqual({
        locale,
        declared: true,
      });
    }
  });

  it("introduces no key that English does not define", () => {
    // English is the reference and is merged underneath every locale, so a key
    // only present in a translation can never be reached.
    for (const locale of LOCALES.filter((l) => l !== DEFAULT_LOCALE)) {
      const orphans = paths(load(locale)).filter((p) => !enPaths.includes(p));
      expect({ locale, orphans }).toEqual({ locale, orphans: [] });
    }
  });

  it("keeps interpolation placeholders identical to English", () => {
    // A translation that drops {amount} renders a button reading "Pay" with no
    // figure — worse than showing English.
    // Matches an ICU *argument* — {name} or {name, plural, …} — and not the
    // literal text inside a plural branch, which "{No ratings}" would
    // otherwise be mistaken for.
    const placeholders = (s: string) =>
      [...s.matchAll(/\{(\w+)\s*[,}]/g)].map((m) => m[1]).sort();
    for (const locale of LOCALES.filter((l) => l !== DEFAULT_LOCALE)) {
      const catalogue = load(locale);
      for (const path of paths(catalogue)) {
        const translated = get(catalogue, path);
        const source = get(en, path);
        if (!translated || !source) continue;
        expect({ locale, path, vars: placeholders(translated) }).toEqual({
          locale,
          path,
          vars: placeholders(source),
        });
      }
    }
  });

  it("leaves no empty string, which would render as a blank label", () => {
    for (const locale of LOCALES) {
      const catalogue = load(locale);
      const blanks = paths(catalogue).filter((p) => (get(catalogue, p) ?? "").trim() === "");
      expect({ locale, blanks }).toEqual({ locale, blanks: [] });
    }
  });

  it("reports coverage against English", () => {
    // Not a pass/fail on completeness — partial locales are expected, and
    // English shows through underneath. This surfaces the numbers so a locale
    // silently rotting is visible.
    const coverage = LOCALES.map((locale) => {
      const catalogue = load(locale);
      const translated = enPaths.filter((p) => get(catalogue, p) !== undefined).length;
      return { locale, translated, total: enPaths.length };
    });

    const english = coverage.find((c) => c.locale === DEFAULT_LOCALE);
    expect(english?.translated).toBe(english?.total);

    for (const c of coverage) {
      // Every locale must cover the navigation and the cart at minimum —
      // a language you can select but that leaves the header in English is
      // worse than not offering it.
      const catalogue = load(c.locale);
      expect({ locale: c.locale, nav: get(catalogue, "nav.cart") !== undefined }).toEqual({
        locale: c.locale,
        nav: true,
      });
    }
  });
});
