/**
 * Cookie consent rules.
 *
 * Pure, so the defaults that decide whether analytics runs before anyone has
 * clicked anything can be tested directly. Getting this wrong in the
 * opt-in direction is a regulatory problem, not a cosmetic one.
 */

export const CONSENT_CATEGORIES = ["essential", "functional", "analytics", "marketing"] as const;
export type ConsentCategory = (typeof CONSENT_CATEGORIES)[number];

export type ConsentChoices = Record<ConsentCategory, boolean>;

/**
 * Bump when the categories or their meaning change materially.
 *
 * A stored consent with an older version is treated as absent, so the banner
 * reappears and the choice is taken again — which is what "re-consent on
 * material change" actually requires.
 */
export const CONSENT_POLICY_VERSION = 2;

/**
 * Regulatory posture by region.
 *
 * `opt_in`  — nothing non-essential runs until the visitor says yes (GDPR,
 *             UK-GDPR, ePrivacy, LGPD, India DPDP).
 * `opt_out` — analytics may run immediately, with a clear way to stop it and
 *             an honoured do-not-sell/share signal (CCPA/CPRA and US states).
 */
export type ConsentRegime = "opt_in" | "opt_out";

/** ISO-3166 alpha-2 codes governed by GDPR or an equivalent opt-in regime. */
const OPT_IN_COUNTRIES = new Set([
  // EEA
  "AT", "BE", "BG", "HR", "CY", "CZ", "DK", "EE", "FI", "FR", "DE", "GR", "HU",
  "IS", "IE", "IT", "LV", "LI", "LT", "LU", "MT", "NL", "NO", "PL", "PT", "RO",
  "SK", "SI", "ES", "SE",
  // UK (UK-GDPR + PECR)
  "GB",
  // Switzerland (revFADP)
  "CH",
  // Brazil (LGPD), India (DPDP), Canada (PIPEDA — implied consent is narrower
  // than the US model, so treated as opt-in here)
  "BR", "IN", "CA",
]);

const OPT_OUT_COUNTRIES = new Set(["US"]);

/**
 * Which regime applies to a visitor.
 *
 * An unknown country resolves to `opt_in` — the strictest option. Guessing
 * `opt_out` for an unrecognised visitor would run analytics on someone the law
 * says must be asked first, and there is no way to un-run it.
 */
export function regimeFor(countryCode: string | null | undefined): ConsentRegime {
  if (!countryCode) return "opt_in";
  const code = countryCode.trim().toUpperCase();
  if (OPT_IN_COUNTRIES.has(code)) return "opt_in";
  if (OPT_OUT_COUNTRIES.has(code)) return "opt_out";
  return "opt_in";
}

/** What runs before the visitor has expressed any choice. */
export function defaultChoices(regime: ConsentRegime): ConsentChoices {
  return {
    // Essential is not a choice: without it there is no session and no cart.
    // It is listed so the UI can show it as always-on rather than hiding it.
    essential: true,
    functional: false,
    // The single line that carries the regulatory difference.
    analytics: regime === "opt_out",
    // Never on by default anywhere. Even under opt-out regimes, "sale or
    // sharing" of personal data is the thing consumers are entitled to refuse.
    marketing: false,
  };
}

export function acceptAll(): ConsentChoices {
  return { essential: true, functional: true, analytics: true, marketing: true };
}

export function rejectAll(): ConsentChoices {
  return { essential: true, functional: false, analytics: false, marketing: false };
}

/** Coerce an arbitrary payload into valid choices, ignoring anything unknown. */
export function normaliseChoices(input: unknown): ConsentChoices {
  const source = (typeof input === "object" && input !== null ? input : {}) as Record<string, unknown>;
  const out = {} as ConsentChoices;
  for (const category of CONSENT_CATEGORIES) {
    out[category] = category === "essential" ? true : source[category] === true;
  }
  return out;
}

export type StoredConsent = {
  version: number;
  choices: ConsentChoices;
  decidedAt: string;
};

/**
 * Does a stored record still count as a decision?
 *
 * False when it predates the current policy version, which is what forces the
 * banner back for a material change rather than silently carrying an old
 * answer forward.
 */
export function isCurrent(stored: StoredConsent | null | undefined): boolean {
  return Boolean(stored && stored.version === CONSENT_POLICY_VERSION);
}

export type CategoryInfo = {
  key: ConsentCategory;
  label: string;
  description: string;
  /** Cannot be switched off. */
  required: boolean;
  examples: string[];
};

/**
 * What each category actually does, in the visitor's terms.
 *
 * Written to be specific: "we use cookies to improve your experience" tells
 * nobody anything and is precisely what regulators object to.
 */
export const CATEGORY_INFO: CategoryInfo[] = [
  {
    key: "essential",
    label: "Essential",
    description:
      "Needed for the site to work at all — keeping you signed in, remembering your cart, and blocking fraudulent requests. These cannot be switched off.",
    required: true,
    examples: ["Sign-in session", "Cart contents", "Security and rate limiting"],
  },
  {
    key: "functional",
    label: "Functional",
    description:
      "Remembers preferences you have set, such as your theme, language and recently viewed products.",
    required: false,
    examples: ["Light/dark theme", "Language choice", "Recently viewed"],
  },
  {
    key: "analytics",
    label: "Analytics",
    description:
      "Tells us which pages people use and where they get stuck, so we can fix it. Aggregated — we do not use it to identify you.",
    required: false,
    examples: ["Page views", "Search terms that returned nothing", "Checkout drop-off"],
  },
  {
    key: "marketing",
    label: "Marketing",
    description:
      "Used to show you relevant offers, and to measure whether an advert led to a purchase. This is the category that involves sharing data with advertising partners.",
    required: false,
    examples: ["Personalised offers", "Advert measurement", "Audience matching"],
  },
];
