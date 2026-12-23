import { serverApiBase } from "@/lib/api-base";

/**
 * The company identity registry, mirrored from the API.
 *
 * The canonical definition lives in `apps/api/src/settings/company.config.ts`
 * and is edited by an administrator under Platform → Company & Legal Identity.
 * The storefront reads it so that entity details, tax identifiers, officers and
 * support contacts appear identically on legal pages, the footer, the help
 * centre, generated documents and outbound email.
 *
 * Every field can legitimately be empty on a fresh install. Render sites must
 * skip blanks rather than printing placeholder text.
 */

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
  cin: string;
  gstin: string;
  pan: string;
  tan: string;
  udyamNumber: string;
  incorporationDate: string;
  registeredAddress: PostalAddress;
  operationalAddress: PostalAddress;
  jurisdiction: string;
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

export interface CompanyBanking {
  accountName: string;
  accountNumber: string;
  ifsc: string;
  bankName: string;
  branch: string;
  upiId: string;
  swift: string;
}

export interface Officer {
  name: string;
  designation: string;
  email: string;
  phone: string;
}

export interface CompanyOfficers {
  grievanceOfficer: Officer;
  nodalOfficer: Officer;
  dpo: Officer;
}

export interface CompanyBrand {
  logoFullUrl: string;
  logoMarkUrl: string;
  logoDarkUrl: string;
  faviconUrl: string;
  primaryColor: string;
  accentColor: string;
  signatory: string;
  sealText: string;
}

export interface DocumentPolicy {
  returnPolicy: string;
  warranty: string;
  declaration: string;
  footerNotes: string[];
  numberSeries: string;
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

const EMPTY_ADDRESS: PostalAddress = {
  line1: "",
  line2: "",
  city: "",
  state: "",
  postalCode: "",
  country: "India",
};

const EMPTY_OFFICER: Officer = { name: "", designation: "", email: "", phone: "" };

/** Shape-complete fallback used when the API is unreachable at build/render time. */
export const COMPANY_FALLBACK: CompanyProfile = {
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
    declaration: "",
    footerNotes: [],
    numberSeries: String(new Date().getFullYear()),
    defaultTaxRatePct: 18,
  },
};

/** Cache tag purged by POST /api/revalidate when an administrator saves. */
export const COMPANY_CACHE_TAG = "company-profile";

/**
 * Fetch the company profile for a Server Component.
 *
 * Tagged so the API can purge it server-to-server the instant an administrator
 * saves — that is what makes edits appear immediately rather than after a cache
 * window. The 60s revalidate is only a backstop for when the purge webhook is
 * unconfigured or fails; without it an edit could sit stale indefinitely.
 *
 * Falls back to a complete empty shape so a legal page never fails to render
 * because the API is down.
 */
export async function getCompany(): Promise<CompanyProfile> {
  try {
    const res = await fetch(`${serverApiBase()}/api/settings/company`, {
      next: { revalidate: 60, tags: [COMPANY_CACHE_TAG] },
    });
    if (!res.ok) return COMPANY_FALLBACK;
    return (await res.json()) as CompanyProfile;
  } catch {
    return COMPANY_FALLBACK;
  }
}

/** Join a postal address into one line, skipping blank parts. */
export function formatAddress(a: PostalAddress): string {
  // `country` defaults to "India", so it alone must not make an address look
  // configured — otherwise an untouched profile renders as a lone "India".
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
 * Build a "Legal name · CIN: x · Registered office: y" line, omitting whichever
 * parts have not been configured. Returns "" when nothing is set, so callers can
 * drop the element entirely rather than render a lone separator.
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
