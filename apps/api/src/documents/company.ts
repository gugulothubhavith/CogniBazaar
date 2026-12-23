import {
  COMPANY_DEFAULTS,
  type CompanyProfile,
  effectiveAddress,
  formatAddress,
} from "../settings/company.config";

/**
 * The flat company block printed on generated documents.
 *
 * These values used to be a hardcoded `COMPANY` constant in this file. They now
 * come from the admin-editable company identity registry (AppSetting rows, see
 * settings/company.config.ts) and are flattened here into the shape the PDF
 * renderer draws with.
 *
 * Every field may legitimately be empty — an administrator who has not yet
 * filled in the registry still needs documents to render. Renderers must skip
 * blank fields rather than printing "undefined".
 */
export interface DocumentCompany {
  /** Registered legal entity name, e.g. "CogniBazaar Technologies Private Limited". */
  name: string;
  /** Short trading name shown when no logo image is available. */
  brand: string;
  gstin: string;
  address: string;
  support: string;
  website: string;
  customerCare: string;
  returnPolicy: string;
  warranty: string;
  signatory: string;
  /** Text inside the circular verification seal. */
  sealText: string;
  /** Admin-configured logo URL, printed on documents when reachable. */
  logoUrl: string;
  /** Statutory declaration printed under the invoice totals. */
  declaration: string;
  /** Payment instructions for business customers; empty when not configured. */
  bank: {
    accountName: string;
    accountNumber: string;
    ifsc: string;
    bankName: string;
    branch: string;
    upiId: string;
  };
  /** Extra footer lines configured by the administrator. */
  footerNotes: string[];
  /** State of supply — decides CGST+SGST (intra-state) vs IGST (inter-state). */
  placeOfSupplyState: string;
  defaultTaxRatePct: number;
}

/** Flatten the company identity registry into the document block. */
export function toDocumentCompany(profile: CompanyProfile): DocumentCompany {
  const { identity, contacts, brand, documents } = profile;
  return {
    name: identity.legalName || identity.brand,
    brand: identity.brand,
    gstin: identity.gstin,
    address: formatAddress(effectiveAddress(identity)),
    support: contacts.supportEmail,
    website: contacts.website,
    customerCare: contacts.customerCarePhone,
    returnPolicy: documents.returnPolicy,
    warranty: documents.warranty,
    signatory: brand.signatory,
    sealText: brand.sealText,
    logoUrl: brand.logoFullUrl,
    declaration: documents.declaration,
    bank: {
      accountName: profile.banking.accountName || identity.legalName,
      accountNumber: profile.banking.accountNumber,
      ifsc: profile.banking.ifsc,
      bankName: profile.banking.bankName,
      branch: profile.banking.branch,
      upiId: profile.banking.upiId,
    },
    footerNotes: documents.footerNotes,
    placeOfSupplyState: identity.placeOfSupplyState,
    defaultTaxRatePct: documents.defaultTaxRatePct,
  };
}

/**
 * Used only when the registry has never been written — keeps a freshly-seeded
 * install able to render a document instead of crashing. Regulatory identifiers
 * stay blank on purpose: a wrong GSTIN on a tax invoice is worse than a missing
 * one.
 */
export const FALLBACK_COMPANY: DocumentCompany = toDocumentCompany(COMPANY_DEFAULTS);

// ── The document types this module can issue ──
export const DOC_TYPES = [
  "customer_invoice",
  "seller_invoice",
  "package_invoice",
  "packing_slip",
  "gst_invoice",
  "credit_note",
  "debit_note",
  "shipping_label",
  "awb_label",
  "return_label",
  "refund_document",
  "warranty_certificate",
] as const;

export type DocType = (typeof DOC_TYPES)[number];
