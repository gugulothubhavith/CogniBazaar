/**
 * The company identity registry — every operator-editable fact about the legal
 * entity behind the platform.
 *
 * These values used to be hardcoded in two places (`documents/company.ts` for
 * generated PDFs and `apps/web/components/legal/company.ts` for policy pages),
 * with placeholder registration numbers and invented officer names. They now
 * live in `AppSetting` rows so an administrator can enter the real details once
 * and have them appear on invoices, shipping labels, emails, legal pages and
 * the storefront footer simultaneously.
 *
 * Regulatory identifiers (CIN/GSTIN/PAN) intentionally default to **empty**
 * rather than to a plausible-looking placeholder: an invoice carrying a wrong
 * GSTIN is a tax-compliance problem, whereas one with the field omitted is
 * merely incomplete. Renderers must treat every field here as possibly blank.
 */

// ── Shapes ───────────────────────────────────────────────────────────────────

export interface PostalAddress {
  line1: string;
  line2: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
}

export interface CompanyIdentity {
  brand: string;
  legalName: string;
  /** Corporate Identity Number (MCA-issued, India). */
  cin: string;
  /** Goods & Services Tax Identification Number of the place of business. */
  gstin: string;
  pan: string;
  /** Tax Deduction & Collection Account Number, shown on TDS-bearing documents. */
  tan: string;
  /** Udyam (MSME) registration — required on invoices to claim MSME payment terms. */
  udyamNumber: string;
  /** Date of incorporation, ISO yyyy-mm-dd. Printed on certificates. */
  incorporationDate: string;
  registeredAddress: PostalAddress;
  /** Operational/warehouse address; falls back to the registered address. */
  operationalAddress: PostalAddress;
  /** Courts having exclusive jurisdiction, printed in the terms of service. */
  jurisdiction: string;
  /** State of supply, used to decide CGST+SGST vs IGST on tax invoices. */
  placeOfSupplyState: string;
}

export interface CompanyContacts {
  supportEmail: string;
  legalEmail: string;
  privacyEmail: string;
  grievanceEmail: string;
  nodalEmail: string;
  dpoEmail: string;
  sellerSupportEmail: string;
  customerCarePhone: string;
  customerCareHours: string;
  website: string;
}

/**
 * Bank details printed on an invoice so a business customer can pay by
 * transfer. Kept in its own section because it is the most sensitive part of
 * the registry and the one most likely to be restricted to finance staff.
 */
export interface CompanyBanking {
  accountName: string;
  accountNumber: string;
  ifsc: string;
  bankName: string;
  branch: string;
  upiId: string;
  /** SWIFT/BIC, for international transfers. */
  swift: string;
}

export interface Officer {
  name: string;
  designation: string;
  email: string;
  phone: string;
}

export interface CompanyOfficers {
  /** Required by India's IT Rules 2021 for intermediaries. */
  grievanceOfficer: Officer;
  /** Consumer Protection (E-Commerce) Rules 2020 nodal contact. */
  nodalOfficer: Officer;
  /** Data Protection Officer — GDPR Art. 37 / DPDP Act. */
  dpo: Officer;
}

export interface CompanyBrand {
  logoFullUrl: string;
  logoMarkUrl: string;
  logoDarkUrl: string;
  faviconUrl: string;
  primaryColor: string;
  accentColor: string;
  /** Printed above the signature line on generated documents. */
  signatory: string;
  /** Text inside the circular verification seal. Keep it short — it must fit. */
  sealText: string;
}

export interface DocumentPolicy {
  returnPolicy: string;
  warranty: string;
  /** Statutory declaration printed under the totals on a tax invoice. */
  declaration: string;
  /** Extra lines printed in the document footer, after the contact details. */
  footerNotes: string[];
  /** Financial-year label used in generated document numbers, e.g. "2026". */
  numberSeries: string;
  /** Default GST rate (%) applied when an invoice carries no explicit rate. */
  defaultTaxRatePct: number;
}

export interface CompanyProfile {
  identity: CompanyIdentity;
  banking: CompanyBanking;
  contacts: CompanyContacts;
  officers: CompanyOfficers;
  brand: CompanyBrand;
  documents: DocumentPolicy;
}

// ── Setting keys ─────────────────────────────────────────────────────────────

export const COMPANY_KEYS = {
  identity: "company_identity",
  banking: "company_banking",
  contacts: "company_contacts",
  officers: "company_officers",
  brand: "company_brand",
  documents: "document_policy",
} as const;

export type CompanyKey = (typeof COMPANY_KEYS)[keyof typeof COMPANY_KEYS];

export function isCompanyKey(key: string): key is CompanyKey {
  return (Object.values(COMPANY_KEYS) as string[]).includes(key);
}

// ── Defaults ─────────────────────────────────────────────────────────────────

const EMPTY_ADDRESS: PostalAddress = {
  line1: "",
  line2: "",
  city: "",
  state: "",
  postalCode: "",
  country: "India",
};

const EMPTY_OFFICER: Officer = { name: "", designation: "", email: "", phone: "" };

export const COMPANY_DEFAULTS: CompanyProfile = {
  identity: {
    brand: "CogniBazaar",
    legalName: "",
    cin: "",
    gstin: "",
    pan: "",
    tan: "",
    udyamNumber: "",
    incorporationDate: "",
    registeredAddress: { ...EMPTY_ADDRESS },
    operationalAddress: { ...EMPTY_ADDRESS },
    jurisdiction: "",
    placeOfSupplyState: "",
  },
  banking: {
    accountName: "",
    accountNumber: "",
    ifsc: "",
    bankName: "",
    branch: "",
    upiId: "",
    swift: "",
  },
  contacts: {
    supportEmail: "",
    legalEmail: "",
    privacyEmail: "",
    grievanceEmail: "",
    nodalEmail: "",
    dpoEmail: "",
    sellerSupportEmail: "",
    customerCarePhone: "",
    customerCareHours: "",
    website: "",
  },
  officers: {
    grievanceOfficer: { ...EMPTY_OFFICER, designation: "Grievance Officer" },
    nodalOfficer: { ...EMPTY_OFFICER, designation: "Nodal Officer — Consumer Protection" },
    dpo: { ...EMPTY_OFFICER, designation: "Data Protection Officer" },
  },
  brand: {
    logoFullUrl: "",
    logoMarkUrl: "",
    logoDarkUrl: "",
    faviconUrl: "",
    primaryColor: "#4f46e5",
    accentColor: "#f59e0b",
    signatory: "Authorised Signatory",
    sealText: "VERIFIED",
  },
  documents: {
    returnPolicy: "",
    warranty: "",
    declaration:
      "We declare that this invoice shows the actual price of the goods described and that all particulars are true and correct.",
    footerNotes: [],
    numberSeries: String(new Date().getFullYear()),
    defaultTaxRatePct: 18,
  },
};

// ── Normalisation ────────────────────────────────────────────────────────────
//  Stored values are arbitrary JSON, so every read is merged over the defaults.
//  This keeps callers free of `?.` chains and guarantees a complete shape even
//  when a setting was written by an older version of the admin UI.

function str(value: unknown, fallback: string): string {
  return typeof value === "string" && value.trim() ? value.trim() : fallback;
}

function address(value: unknown, fallback: PostalAddress): PostalAddress {
  const v = (value ?? {}) as Partial<PostalAddress>;
  return {
    line1: str(v.line1, fallback.line1),
    line2: str(v.line2, fallback.line2),
    city: str(v.city, fallback.city),
    state: str(v.state, fallback.state),
    postalCode: str(v.postalCode, fallback.postalCode),
    country: str(v.country, fallback.country),
  };
}

function officer(value: unknown, fallback: Officer): Officer {
  const v = (value ?? {}) as Partial<Officer>;
  return {
    name: str(v.name, fallback.name),
    designation: str(v.designation, fallback.designation),
    email: str(v.email, fallback.email),
    phone: str(v.phone, fallback.phone),
  };
}

export function normaliseIdentity(value: unknown): CompanyIdentity {
  const v = (value ?? {}) as Partial<CompanyIdentity>;
  const d = COMPANY_DEFAULTS.identity;
  return {
    brand: str(v.brand, d.brand),
    legalName: str(v.legalName, d.legalName),
    cin: str(v.cin, d.cin).toUpperCase(),
    gstin: str(v.gstin, d.gstin).toUpperCase(),
    pan: str(v.pan, d.pan).toUpperCase(),
    tan: str(v.tan, d.tan).toUpperCase(),
    udyamNumber: str(v.udyamNumber, d.udyamNumber).toUpperCase(),
    incorporationDate: str(v.incorporationDate, d.incorporationDate),
    registeredAddress: address(v.registeredAddress, d.registeredAddress),
    operationalAddress: address(v.operationalAddress, d.operationalAddress),
    jurisdiction: str(v.jurisdiction, d.jurisdiction),
    placeOfSupplyState: str(v.placeOfSupplyState, d.placeOfSupplyState),
  };
}

export function normaliseBanking(value: unknown): CompanyBanking {
  const v = (value ?? {}) as Partial<CompanyBanking>;
  const d = COMPANY_DEFAULTS.banking;
  return {
    accountName: str(v.accountName, d.accountName),
    accountNumber: str(v.accountNumber, d.accountNumber),
    ifsc: str(v.ifsc, d.ifsc).toUpperCase(),
    bankName: str(v.bankName, d.bankName),
    branch: str(v.branch, d.branch),
    upiId: str(v.upiId, d.upiId),
    swift: str(v.swift, d.swift).toUpperCase(),
  };
}

export function normaliseContacts(value: unknown): CompanyContacts {
  const v = (value ?? {}) as Partial<CompanyContacts>;
  const d = COMPANY_DEFAULTS.contacts;
  return {
    supportEmail: str(v.supportEmail, d.supportEmail),
    legalEmail: str(v.legalEmail, d.legalEmail),
    privacyEmail: str(v.privacyEmail, d.privacyEmail),
    grievanceEmail: str(v.grievanceEmail, d.grievanceEmail),
    nodalEmail: str(v.nodalEmail, d.nodalEmail),
    dpoEmail: str(v.dpoEmail, d.dpoEmail),
    sellerSupportEmail: str(v.sellerSupportEmail, d.sellerSupportEmail),
    customerCarePhone: str(v.customerCarePhone, d.customerCarePhone),
    customerCareHours: str(v.customerCareHours, d.customerCareHours),
    website: str(v.website, d.website),
  };
}

export function normaliseOfficers(value: unknown): CompanyOfficers {
  const v = (value ?? {}) as Partial<CompanyOfficers>;
  const d = COMPANY_DEFAULTS.officers;
  return {
    grievanceOfficer: officer(v.grievanceOfficer, d.grievanceOfficer),
    nodalOfficer: officer(v.nodalOfficer, d.nodalOfficer),
    dpo: officer(v.dpo, d.dpo),
  };
}

export function normaliseBrand(value: unknown): CompanyBrand {
  const v = (value ?? {}) as Partial<CompanyBrand>;
  const d = COMPANY_DEFAULTS.brand;
  return {
    logoFullUrl: str(v.logoFullUrl, d.logoFullUrl),
    logoMarkUrl: str(v.logoMarkUrl, d.logoMarkUrl),
    logoDarkUrl: str(v.logoDarkUrl, d.logoDarkUrl),
    faviconUrl: str(v.faviconUrl, d.faviconUrl),
    primaryColor: str(v.primaryColor, d.primaryColor),
    accentColor: str(v.accentColor, d.accentColor),
    signatory: str(v.signatory, d.signatory),
    sealText: str(v.sealText, d.sealText),
  };
}

export function normaliseDocumentPolicy(value: unknown): DocumentPolicy {
  const v = (value ?? {}) as Partial<DocumentPolicy>;
  const d = COMPANY_DEFAULTS.documents;
  const rate = Number(v.defaultTaxRatePct);
  return {
    returnPolicy: str(v.returnPolicy, d.returnPolicy),
    warranty: str(v.warranty, d.warranty),
    declaration: str(v.declaration, d.declaration),
    footerNotes: Array.isArray(v.footerNotes)
      ? v.footerNotes.filter((n): n is string => typeof n === "string" && !!n.trim())
      : d.footerNotes,
    numberSeries: str(v.numberSeries, d.numberSeries),
    defaultTaxRatePct:
      Number.isFinite(rate) && rate >= 0 && rate <= 100 ? rate : d.defaultTaxRatePct,
  };
}

// ── Formatting helpers shared by PDF, email and web renderers ────────────────

/** Join a postal address into a single line, skipping blank parts. */
export function formatAddress(a: PostalAddress): string {
  // `country` defaults to "India", so it alone must not make an address look
  // configured — otherwise an untouched profile renders as a lone "India" in
  // the storefront footer and on invoices.
  if (!hasAddress(a)) return "";
  return [a.line1, a.line2, a.city, a.state, a.postalCode, a.country]
    .map((p) => p.trim())
    .filter(Boolean)
    .join(", ");
}

/** True once an address carries a real locality, not just a defaulted country. */
export function hasAddress(a: PostalAddress): boolean {
  return [a.line1, a.line2, a.city, a.postalCode].some((p) => p.trim().length > 0);
}

/** The operational address when set, otherwise the registered one. */
export function effectiveAddress(identity: CompanyIdentity): PostalAddress {
  return hasAddress(identity.operationalAddress)
    ? identity.operationalAddress
    : identity.registeredAddress;
}

/**
 * A one-line entity disclosure — "Legal name · CIN: x · Registered office: y" —
 * omitting whichever parts are unconfigured. Returns "" when nothing is set, so
 * callers drop the element entirely rather than render a lone separator.
 */
export function entityLine(identity: CompanyIdentity): string {
  const address = formatAddress(identity.registeredAddress);
  return [
    identity.legalName,
    identity.cin && `CIN: ${identity.cin}`,
    identity.gstin && `GSTIN: ${identity.gstin}`,
    address && `Registered office: ${address}`,
  ]
    .filter(Boolean)
    .join(" · ");
}

// ── Derivation ───────────────────────────────────────────────────────────────
//  A GSTIN is not an opaque string: characters 1-2 are the state code and 3-12
//  are the holder's PAN. Deriving those saves re-typing values that must agree,
//  and lets a mismatch be caught rather than silently producing wrong invoices.

/** GST state codes → state name (as of the 2020 UT mergers). */
const GST_STATE_CODES: Record<string, string> = {
  "01": "Jammu & Kashmir",
  "02": "Himachal Pradesh",
  "03": "Punjab",
  "04": "Chandigarh",
  "05": "Uttarakhand",
  "06": "Haryana",
  "07": "Delhi",
  "08": "Rajasthan",
  "09": "Uttar Pradesh",
  "10": "Bihar",
  "11": "Sikkim",
  "12": "Arunachal Pradesh",
  "13": "Nagaland",
  "14": "Manipur",
  "15": "Mizoram",
  "16": "Tripura",
  "17": "Meghalaya",
  "18": "Assam",
  "19": "West Bengal",
  "20": "Jharkhand",
  "21": "Odisha",
  "22": "Chhattisgarh",
  "23": "Madhya Pradesh",
  "24": "Gujarat",
  "26": "Dadra & Nagar Haveli and Daman & Diu",
  "27": "Maharashtra",
  "29": "Karnataka",
  "30": "Goa",
  "31": "Lakshadweep",
  "32": "Kerala",
  "33": "Tamil Nadu",
  "34": "Puducherry",
  "35": "Andaman & Nicobar Islands",
  "36": "Telangana",
  "37": "Andhra Pradesh",
  "38": "Ladakh",
  "97": "Other Territory",
};

/**
 * Every state/UT a GST place of supply can name, alphabetically.
 *
 * This is the canonical list: delivery addresses are validated against it and
 * the storefront's state picker is populated from it, so a buyer's state always
 * compares cleanly against the company's place of supply. A free-text state
 * ("karnataka", "KA", "Bangalore") silently defeats that comparison and files
 * the wrong tax.
 */
export const GST_STATE_NAMES: readonly string[] = Object.values(GST_STATE_CODES)
  .filter((name) => name !== "Other Territory")
  .sort((a, b) => a.localeCompare(b));

/** The state a GSTIN is registered in, or "" if it cannot be determined. */
export function stateFromGstin(gstin: string): string {
  const code = gstin.trim().slice(0, 2);
  return GST_STATE_CODES[code] ?? "";
}

/** The PAN embedded in a GSTIN (characters 3-12), or "" when malformed. */
export function panFromGstin(gstin: string): string {
  const g = gstin.trim().toUpperCase();
  if (!GSTIN_RE.test(g)) return "";
  return g.slice(2, 12);
}

/**
 * Fill in whatever can be inferred from what the administrator already typed.
 *
 * Only ever fills BLANK fields — an explicit value is never overwritten, so a
 * deliberate override survives and any disagreement is reported by validation
 * instead of being silently "corrected".
 */
export function deriveIdentity(v: CompanyIdentity): CompanyIdentity {
  const derived = { ...v };
  const gstState = stateFromGstin(v.gstin);

  if (!derived.placeOfSupplyState && gstState) derived.placeOfSupplyState = gstState;
  if (!derived.pan) derived.pan = panFromGstin(v.gstin);
  if (!derived.registeredAddress.state && gstState) {
    derived.registeredAddress = { ...derived.registeredAddress, state: gstState };
  }
  // Jurisdiction conventionally names the courts where the registered office is.
  if (!derived.jurisdiction && derived.registeredAddress.city) {
    const { city, state } = derived.registeredAddress;
    derived.jurisdiction = state ? `${city}, ${state}` : city;
  }
  return derived;
}

// ── Validation ───────────────────────────────────────────────────────────────
//  Format checks only, and only for values that were actually supplied — an
//  administrator must be able to save a partially-filled profile and come back
//  to it. Returns human-readable messages; an empty array means valid.

const GSTIN_RE = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][0-9A-Z]Z[0-9A-Z]$/;
const CIN_RE = /^[LUu][0-9]{5}[A-Z]{2}[0-9]{4}[A-Z]{3}[0-9]{6}$/;
const PAN_RE = /^[A-Z]{5}[0-9]{4}[A-Z]$/;
const TAN_RE = /^[A-Z]{4}[0-9]{5}[A-Z]$/;
const IFSC_RE = /^[A-Z]{4}0[A-Z0-9]{6}$/;
const UDYAM_RE = /^UDYAM-[A-Z]{2}-[0-9]{2}-[0-9]{7}$/;
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const E164_RE = /^\+[1-9]\d{7,14}$/;
const HEX_COLOR_RE = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

function checkEmail(errors: string[], label: string, value: string): void {
  if (value && !EMAIL_RE.test(value)) errors.push(`${label} is not a valid email address`);
}

function checkPhone(errors: string[], label: string, value: string): void {
  if (value && !E164_RE.test(value)) {
    errors.push(`${label} must be in E.164 format, e.g. +918041234567`);
  }
}

function checkUrl(errors: string[], label: string, value: string): void {
  if (!value) return;
  try {
    const { protocol } = new URL(value);
    if (protocol !== "https:" && protocol !== "http:") {
      errors.push(`${label} must be an http(s) URL`);
    }
  } catch {
    errors.push(`${label} is not a valid URL`);
  }
}

export function validateIdentity(v: CompanyIdentity): string[] {
  const errors: string[] = [];
  if (v.gstin && !GSTIN_RE.test(v.gstin)) {
    errors.push("GSTIN must be 15 characters, e.g. 29AAACC0000A1Z5");
  }
  if (v.cin && !CIN_RE.test(v.cin)) {
    errors.push("CIN must be 21 characters, e.g. U47912KA2026PTC000000");
  }
  if (v.pan && !PAN_RE.test(v.pan)) {
    errors.push("PAN must be 10 characters, e.g. AAACC0000A");
  }
  if (v.tan && !TAN_RE.test(v.tan)) {
    errors.push("TAN must be 10 characters, e.g. BLRC12345F");
  }
  if (v.udyamNumber && !UDYAM_RE.test(v.udyamNumber)) {
    errors.push("Udyam number must look like UDYAM-TG-01-1234567");
  }
  if (v.incorporationDate && !ISO_DATE_RE.test(v.incorporationDate)) {
    errors.push("Incorporation date must be in yyyy-mm-dd format");
  }

  // A GSTIN encodes its state in the first two digits, so the two must agree or
  // every generated tax invoice picks the wrong CGST/SGST-vs-IGST split.
  if (v.gstin && GSTIN_RE.test(v.gstin)) {
    if (!v.placeOfSupplyState) {
      errors.push("Place of supply state is required once a GSTIN is set");
    } else {
      const gstState = stateFromGstin(v.gstin);
      if (gstState && gstState.toLowerCase() !== v.placeOfSupplyState.trim().toLowerCase()) {
        errors.push(
          `GSTIN ${v.gstin.slice(0, 2)} is registered in ${gstState}, but the place of supply is ` +
            `"${v.placeOfSupplyState}" — these must match or every invoice is taxed incorrectly`,
        );
      }
    }
    // The PAN is embedded in the GSTIN, so a separate value cannot disagree.
    const embedded = panFromGstin(v.gstin);
    if (v.pan && embedded && v.pan !== embedded) {
      errors.push(`PAN does not match the one embedded in the GSTIN (${embedded})`);
    }
  }
  return errors;
}

export function validateContacts(v: CompanyContacts): string[] {
  const errors: string[] = [];
  checkEmail(errors, "Support email", v.supportEmail);
  checkEmail(errors, "Legal email", v.legalEmail);
  checkEmail(errors, "Privacy email", v.privacyEmail);
  checkEmail(errors, "Grievance email", v.grievanceEmail);
  checkEmail(errors, "Nodal email", v.nodalEmail);
  checkEmail(errors, "DPO email", v.dpoEmail);
  checkEmail(errors, "Seller support email", v.sellerSupportEmail);
  checkPhone(errors, "Customer care phone", v.customerCarePhone);
  checkUrl(errors, "Website", v.website);
  return errors;
}

export function validateBanking(v: CompanyBanking): string[] {
  const errors: string[] = [];
  if (v.ifsc && !IFSC_RE.test(v.ifsc)) {
    errors.push("IFSC must be 11 characters with '0' in position 5, e.g. HDFC0001234");
  }
  if (v.accountNumber && !/^[0-9]{6,20}$/.test(v.accountNumber)) {
    errors.push("Account number must be 6-20 digits");
  }
  if (v.upiId && !/^[\w.\-]{2,}@[a-zA-Z]{2,}$/.test(v.upiId)) {
    errors.push("UPI ID must look like name@bank");
  }
  if (v.swift && !/^[A-Z]{6}[A-Z0-9]{2}([A-Z0-9]{3})?$/.test(v.swift)) {
    errors.push("SWIFT/BIC must be 8 or 11 characters");
  }
  // Bank details are useless in pieces — an account number with no IFSC cannot
  // be paid into.
  if (v.accountNumber && !v.ifsc) errors.push("An IFSC is required alongside the account number");
  return errors;
}

export function validateOfficers(v: CompanyOfficers): string[] {
  const errors: string[] = [];
  const each: [string, Officer][] = [
    ["Grievance officer", v.grievanceOfficer],
    ["Nodal officer", v.nodalOfficer],
    ["Data protection officer", v.dpo],
  ];
  for (const [label, o] of each) {
    checkEmail(errors, `${label} email`, o.email);
    checkPhone(errors, `${label} phone`, o.phone);
    // A named officer with no contact route defeats the point of publishing one.
    if (o.name && !o.email) errors.push(`${label} must have an email address`);
  }
  return errors;
}

export function validateBrand(v: CompanyBrand): string[] {
  const errors: string[] = [];
  checkUrl(errors, "Full logo URL", v.logoFullUrl);
  checkUrl(errors, "Logo mark URL", v.logoMarkUrl);
  checkUrl(errors, "Dark logo URL", v.logoDarkUrl);
  checkUrl(errors, "Favicon URL", v.faviconUrl);
  if (v.primaryColor && !HEX_COLOR_RE.test(v.primaryColor)) {
    errors.push("Primary colour must be a hex value, e.g. #4f46e5");
  }
  if (v.accentColor && !HEX_COLOR_RE.test(v.accentColor)) {
    errors.push("Accent colour must be a hex value, e.g. #f59e0b");
  }
  // The seal is a fixed-diameter circle in the PDF; longer text overflows it.
  if (v.sealText.length > 16) errors.push("Seal text must be 16 characters or fewer");
  return errors;
}

export function validateDocumentPolicy(v: DocumentPolicy): string[] {
  const errors: string[] = [];
  if (!/^\d{4}(-\d{2,4})?$/.test(v.numberSeries)) {
    errors.push('Number series must look like "2026" or "2026-27"');
  }
  if (v.footerNotes.length > 6) errors.push("At most 6 footer notes fit on a document");
  return errors;
}

/** Normalise + validate a company setting in one step. Throws nothing; returns both. */
export function normaliseAndValidate(
  key: CompanyKey,
  value: unknown,
): { value: unknown; errors: string[] } {
  switch (key) {
    case COMPANY_KEYS.identity: {
      // Derive before validating so an administrator who enters only a GSTIN
      // gets the state, PAN and jurisdiction filled in automatically.
      const v = deriveIdentity(normaliseIdentity(value));
      return { value: v, errors: validateIdentity(v) };
    }
    case COMPANY_KEYS.banking: {
      const v = normaliseBanking(value);
      return { value: v, errors: validateBanking(v) };
    }
    case COMPANY_KEYS.contacts: {
      const v = normaliseContacts(value);
      return { value: v, errors: validateContacts(v) };
    }
    case COMPANY_KEYS.officers: {
      const v = normaliseOfficers(value);
      return { value: v, errors: validateOfficers(v) };
    }
    case COMPANY_KEYS.brand: {
      const v = normaliseBrand(value);
      return { value: v, errors: validateBrand(v) };
    }
    case COMPANY_KEYS.documents: {
      const v = normaliseDocumentPolicy(value);
      return { value: v, errors: validateDocumentPolicy(v) };
    }
  }
}
