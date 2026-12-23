import type { CompanyProfile } from "@/lib/data/company";
import type { ComponentType } from "react";
import { CookieContent } from "./cookie-content";
import { GrievanceContent } from "./grievance-content";
import { LicensesContent } from "./licenses-content";
import { PrivacyContent } from "./privacy-content";
import { RefundContent } from "./refund-content";
import { SellerAgreementContent } from "./seller-agreement-content";
import { ShippingContent } from "./shipping-content";
import { TermsContent } from "./terms-content";

/** Every policy body renders from the admin-editable company registry. */
export type PolicyContentProps = { company: CompanyProfile };

export type Policy = {
  slug: string;
  title: string;
  description: string;
  Content: ComponentType<PolicyContentProps>;
};

/** Single source of truth for the legal hub: routes, footer, and index cards. */
export const POLICIES: Policy[] = [
  {
    slug: "terms",
    title: "Terms of Use",
    description: "The agreement governing your use of the CogniBazaar marketplace.",
    Content: TermsContent,
  },
  {
    slug: "privacy",
    title: "Privacy Policy",
    description: "How we process personal data under the DPDP Act, 2023 — and your rights.",
    Content: PrivacyContent,
  },
  {
    slug: "refund-cancellation",
    title: "Refund & Cancellation Policy",
    description:
      "Cancellation windows, return eligibility, and refund timelines per payment method.",
    Content: RefundContent,
  },
  {
    slug: "shipping",
    title: "Shipping & Delivery Policy",
    description: "Delivery timelines, charges, tracking, and failed-delivery handling.",
    Content: ShippingContent,
  },
  {
    slug: "seller-agreement",
    title: "Seller Agreement",
    description: "KYC, listing duties, fulfilment SLAs, commissions, and settlements for sellers.",
    Content: SellerAgreementContent,
  },
  {
    slug: "grievance",
    title: "Grievance Redressal",
    description:
      "Grievance Officer contact, 48-hour acknowledgment, resolution SLAs, and escalation path.",
    Content: GrievanceContent,
  },
  {
    slug: "cookies",
    title: "Cookie Policy",
    description:
      "What each cookie category does, what runs before you choose, and how your choice is recorded.",
    Content: CookieContent,
  },
  {
    slug: "licenses",
    title: "Open-source Licenses",
    description: "Attribution and license texts for the open-source software we build on.",
    Content: LicensesContent,
  },
];

export function getPolicy(slug: string): Policy | undefined {
  return POLICIES.find((p) => p.slug === slug);
}

/**
 * Effective date shown on the legal hub and every policy page.
 *
 * Deliberately a build-time constant rather than an admin setting: the date a
 * policy took effect is a property of the *text*, so it must change when the
 * wording changes — not whenever someone edits a phone number. Bump it in the
 * same commit that edits any policy body.
 */
export const LEGAL_LAST_UPDATED = "16 August 2026";
