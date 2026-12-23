import { legalFacts } from "./legal-facts";
import type { PolicyContentProps } from "./policies";
import { CounselNote, PolicyList, PolicySection } from "./policy-ui";

export function SellerAgreementContent({ company }: PolicyContentProps) {
  const COMPANY = legalFacts(company);
  return (
    <div className="space-y-8">
      <PolicySection title="1. Onboarding & KYC">
        <p>
          To sell on {COMPANY.brand} you must register a business account and complete KYC: business
          name, GSTIN (or a valid exemption declaration for categories where GST registration is not
          mandatory), PAN, bank account for settlements, and a registered address. Accounts activate
          only after our review approves the application; we may ask for supporting documents and
          may decline or revoke onboarding for failed verification, misrepresentation, or legal
          risk.
        </p>
      </PolicySection>

      <PolicySection title="2. Listings & catalog duties">
        <PolicyList
          items={[
            "List only genuine products you are legally authorised to sell; counterfeit or infringing listings are delisted and settlements connected to them withheld.",
            "Display accurate descriptions, images of the actual product, total price inclusive of taxes, and the country of origin as required by the Legal Metrology (Packaged Commodities) Rules, 2011.",
            "Keep stock and pricing current — per-size stock where applicable; repeated cancellations due to stale inventory count as SLA breaches.",
            "Mandatory declarations (expiry dates, safety warnings, energy labels) must appear on the listing where the law requires them.",
          ]}
        />
      </PolicySection>

      <PolicySection title="3. Orders, fulfilment & documents">
        <PolicyList
          items={[
            "Accept or reject new orders within 24 hours; accepted orders must be packed and handed to the carrier within the SLA shown on the order.",
            "Use the platform-generated AWB label, shipping label, and packing invoice for every shipment — printable from the seller Orders page.",
            "Advance status honestly (packed → shipped → out for delivery); delivery confirmation is recorded by the platform.",
            "After-sales obligations (statutory warranty, manufacturer guarantee) remain the seller's responsibility.",
          ]}
        />
      </PolicySection>

      <PolicySection title="4. Commissions, fees & settlements">
        <p>
          {COMPANY.brand} charges a category-based commission (published in the seller fee schedule)
          plus applicable subscription fees. Settlements are remitted to your registered bank
          account on the published settlement cycle, net of commissions, fees, refunds, and
          chargebacks. A settlement statement accompanies every payout. You are responsible for your
          own GST compliance, invoicing accuracy, and TCS/TDS reconciliation.
        </p>
      </PolicySection>

      <PolicySection title="5. Returns & disputes">
        <p>
          Customer returns follow the Refund &amp; Cancellation Policy. Return-fraud protection
          applies: quality-check evidence is reviewed before a refund is charged back to you, and
          you may dispute a return within 7 days of the pickup with photographic evidence through
          the seller portal.
        </p>
      </PolicySection>

      <PolicySection title="6. Conduct & prohibited practices">
        <PolicyList
          items={[
            "No fake or incentivised reviews, self-purchases to manipulate rankings, or misleading urgency claims.",
            "No off-platform diversion of customers acquired through the platform.",
            "No listing of prohibited or restricted goods (weapons, drugs, wildlife products, recalled items, etc.).",
            "Indemnity: you indemnify the platform against claims arising from your products, listings, IP infringement, or non-compliance with law — including counterfeit claims.",
          ]}
        />
      </PolicySection>

      <PolicySection title="7. Suspension & termination">
        <p>
          Repeated SLA breaches, policy violations, counterfeit findings, or legal orders may lead
          to listing removal, account suspension, or termination. Pending lawful dues are settled
          after netting refunds, chargebacks, and penalties. Either party may terminate with 30
          days&rsquo; notice; statutory obligations survive termination.
        </p>
      </PolicySection>

      <PolicySection title="8. Governing law & grievances">
        <p>
          This agreement is governed by Indian law with exclusive jurisdiction at{" "}
          {COMPANY.jurisdiction}. Seller grievances follow the same Grievance Redressal mechanism
          and SLAs as customer complaints — raise them from the seller portal or write to{" "}
          {COMPANY.grievanceOfficer.email}.
        </p>
      </PolicySection>

      <CounselNote />
    </div>
  );
}
