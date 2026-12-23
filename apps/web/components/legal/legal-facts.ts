import { type CompanyProfile, effectiveAddress, formatAddress } from "@/lib/data/company";

/**
 * Flattens the company identity registry into the shape the policy bodies read.
 *
 * These components were originally written against a hardcoded `COMPANY`
 * constant containing placeholder registration numbers and invented officer
 * names. Rather than rewrite 36 inline references across seven documents — and
 * risk missing one, leaving a fictional grievance officer on a legally
 * significant page — each component now derives the same flat shape from the
 * live registry through this adapter.
 *
 * Unset fields fall back to wording that still reads as a sentence, so a
 * partially-configured profile produces "our Grievance Officer" rather than a
 * dangling "  — ".
 */
export interface LegalFacts {
  brand: string;
  legalName: string;
  cin: string;
  gstin: string;
  registeredAddress: string;
  jurisdiction: string;
  supportEmail: string;
  legalEmail: string;
  privacyEmail: string;
  customerCarePhone: string;
  customerCareHours: string;
  grievanceOfficer: Officer;
  nodalOfficer: Officer;
  dpo: Officer;
}

interface Officer {
  name: string;
  designation: string;
  email: string;
  phone: string;
}

/** Prefer a configured value; otherwise use wording that keeps the prose intact. */
function or(value: string, fallback: string): string {
  return value.trim() || fallback;
}

export function legalFacts(company: CompanyProfile): LegalFacts {
  const { identity, contacts, officers } = company;
  const brand = identity.brand;
  // Policies name the operating entity; before one is registered, the trading
  // name is the honest stand-in.
  const legalName = or(identity.legalName, brand);
  const support = or(contacts.supportEmail, "");

  const officer = (o: Officer, role: string): Officer => ({
    name: or(o.name, `our ${role}`),
    designation: or(o.designation, role),
    email: or(o.email, support),
    phone: o.phone.trim(),
  });

  return {
    brand,
    legalName,
    cin: identity.cin,
    gstin: identity.gstin,
    registeredAddress: formatAddress(effectiveAddress(identity)),
    jurisdiction: or(identity.jurisdiction, "the courts of our registered office"),
    supportEmail: support,
    legalEmail: or(contacts.legalEmail, support),
    privacyEmail: or(contacts.privacyEmail, support),
    customerCarePhone: contacts.customerCarePhone,
    customerCareHours: or(contacts.customerCareHours, "customer-care hours"),
    grievanceOfficer: officer(officers.grievanceOfficer, "Grievance Officer"),
    nodalOfficer: officer(officers.nodalOfficer, "Nodal Officer"),
    dpo: officer(officers.dpo, "Data Protection Officer"),
  };
}
