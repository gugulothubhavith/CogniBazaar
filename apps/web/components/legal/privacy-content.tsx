import { legalFacts } from "./legal-facts";
import { RegionalRights } from "./regional-rights";
import type { PolicyContentProps } from "./policies";
import { CounselNote, PolicyList, PolicySection, PolicyTable } from "./policy-ui";

export function PrivacyContent({ company }: PolicyContentProps) {
  const COMPANY = legalFacts(company);
  return (
    <div className="space-y-8">
      <PolicySection title="1. Scope">
        <p>
          This Privacy Policy explains how {COMPANY.legalName} (&ldquo;{COMPANY.brand}&rdquo;)
          processes personal data of customers and sellers, as a Data Fiduciary under the Digital
          Personal Data Protection Act, 2023 (&ldquo;DPDP Act&rdquo;) and the Information Technology
          Act, 2000. It applies to the website, apps, and support channels.
        </p>
      </PolicySection>

      <PolicySection title="2. What we collect & why">
        <PolicyTable
          head={["Data category", "Examples", "Purpose", "Legal basis"]}
          rows={[
            [
              "Account data",
              "Name, email, phone, password hash",
              "Account creation, email OTP verification, login security",
              "Consent; contract performance",
            ],
            [
              "Order & payment data",
              "Addresses, order history, payment reference IDs (never full card numbers)",
              "Order fulfilment, invoicing, refunds, fraud prevention",
              "Contract performance; legal obligation (tax)",
            ],
            [
              "Seller KYC data",
              "Business name, GSTIN, PAN, bank details",
              "Seller onboarding, settlements, statutory compliance",
              "Contract performance; legal obligation",
            ],
            [
              "Usage & device data",
              "Pages viewed, searches, device type, IP address",
              "Security, service improvement, personalised recommendations (optional)",
              "Consent; legitimate platform security",
            ],
            [
              "Support data",
              "Tickets, complaint records, call/chat logs",
              "Grievance redressal, service quality",
              "Contract performance; legal obligation",
            ],
          ]}
        />
      </PolicySection>

      <PolicySection title="3. Your rights as a Data Principal">
        <p>Under the DPDP Act you may, at any time:</p>
        <PolicyList
          items={[
            <>
              <strong>Access</strong> — get a summary of your personal data and processing
              activities (Account → Privacy Center → Request export, or email {COMPANY.privacyEmail}
              ).
            </>,
            <>
              <strong>Correction & erasure</strong> — update inaccurate data from account settings,
              or ask us to erase data no longer required (Account → Privacy Center → Delete
              account).
            </>,
            <>
              <strong>Grievance redressal</strong> — raise privacy complaints with our Grievance
              Officer (see the Grievance Redressal page); we acknowledge within 48 hours.
            </>,
            <>
              <strong>Nomination</strong> — nominate a person to exercise your rights in the event
              of death or incapacity, by writing to {COMPANY.privacyEmail}.
            </>,
            <>
              <strong>Withdraw consent</strong> — switch off optional processing (personalised ads,
              activity tracking) in the Privacy Center, or reject optional cookies from the cookie
              banner. Withdrawal doesn&rsquo;t affect processing already carried out.
            </>,
          ]}
        />
        <p>
          If unsatisfied with our response, you may escalate to the{" "}
          <strong>Data Protection Board of India</strong> in the manner prescribed under the DPDP
          Act.
        </p>
      </PolicySection>

      <PolicySection title="4. Sharing">
        <p>
          We share personal data only with processors who help us operate — payment gateways,
          logistics partners, cloud hosting, and communication providers — under contracts that
          restrict use to our instructions; with sellers, limited to what is needed to fulfil your
          order; and with authorities where required by law. We do not sell personal data.
        </p>
      </PolicySection>

      <PolicySection title="5. Children's data">
        <p>
          The platform is not directed at children. We do not knowingly process a child&rsquo;s data
          without verifiable parental consent, and we do not undertake tracking, behavioural
          monitoring, or targeted advertising directed at children, as required by Section 9 of the
          DPDP Act.
        </p>
      </PolicySection>

      <PolicySection title="6. Security & breach notification">
        <p>
          We use encryption in transit, hashed credentials, role-based access, audit logging, and
          rate limiting. In the event of a personal-data breach we will notify the Data Protection
          Board and affected Data Principals in the form and timeline prescribed under the DPDP Act,
          and CERT-In where applicable.
        </p>
      </PolicySection>

      <PolicySection title="7. Retention">
        <PolicyTable
          head={["Data", "Retention"]}
          rows={[
            ["Account profile", "Life of the account + 90 days after deletion request"],
            ["Orders, invoices, settlement records", "8 years (tax and audit obligations)"],
            ["Support & grievance tickets", "3 years from closure"],
            ["Security logs", "180 days (CERT-In directions)"],
            ["Marketing preferences", "Until consent is withdrawn"],
          ]}
        />
      </PolicySection>

      <PolicySection title="8. Cookies">
        <p>
          Strictly-necessary cookies always run (session, security). Optional analytics and
          preference cookies load only after you accept them in the consent banner; you can change
          your choice any time by clearing site data or from the Privacy Center.
        </p>
      </PolicySection>

      <PolicySection title="9. Contact">
        <p>
          Data Protection Officer: <strong>{COMPANY.dpo.name}</strong>, {COMPANY.dpo.designation} —{" "}
          {COMPANY.dpo.email}. Registered office: {COMPANY.registeredAddress}.
        </p>
      </PolicySection>

      <CounselNote />
      <RegionalRights company={company} />
    </div>
  );
}
