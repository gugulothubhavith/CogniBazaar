import { legalFacts } from "./legal-facts";
import type { PolicyContentProps } from "./policies";
import { CounselNote, PolicyList, PolicySection, PolicyTable } from "./policy-ui";

export function GrievanceContent({ company }: PolicyContentProps) {
  const COMPANY = legalFacts(company);
  return (
    <div className="space-y-8">
      <PolicySection title="1. Grievance Officer">
        <p>
          As required by Rule 4(4)–(5) of the Consumer Protection (E-Commerce) Rules, 2020 and the
          Information Technology (Intermediary Guidelines and Digital Media Ethics Code) Rules,
          2021, {COMPANY.legalName} has appointed a resident Grievance Officer:
        </p>
        <div className="rounded-2xl border border-border bg-card/40 p-5 text-sm">
          <p className="font-semibold text-foreground">{COMPANY.grievanceOfficer.name}</p>
          <p>{COMPANY.grievanceOfficer.designation}</p>
          <p>
            Email: <strong>{COMPANY.grievanceOfficer.email}</strong>
          </p>
          <p>
            Phone: <strong>{COMPANY.grievanceOfficer.phone}</strong> ({COMPANY.customerCareHours})
          </p>
          <p className="mt-2">{COMPANY.legalName}</p>
          <p>{COMPANY.registeredAddress}</p>
        </div>
      </PolicySection>

      <PolicySection title="2. How to raise a complaint">
        <PolicyList
          items={[
            "In-app: Help → Contact us, or from the order's Help option — fastest route, automatically linked to your order.",
            <>
              Email: {COMPANY.grievanceOfficer.email} with your order ID and a description of the
              issue.
            </>,
            <>Phone: {COMPANY.grievanceOfficer.phone} during customer-care hours.</>,
            "Post: write to the Grievance Officer at the registered address above.",
          ]}
        />
        <p>
          Every complaint receives a <strong>ticket number</strong> immediately, which you can use
          to track status until closure.
        </p>
      </PolicySection>

      <PolicySection title="3. Service levels">
        <PolicyTable
          head={["Stage", "Timeline"]}
          rows={[
            ["Acknowledgment with ticket number", "Within 48 hours of receipt"],
            [
              "Resolution — consumer complaints (E-Commerce Rules, 2020)",
              "Within 1 month of receipt",
            ],
            [
              "Content / platform complaints under the IT Rules, 2021",
              "Acknowledged within 24 hours; resolved within 15 days",
            ],
            [
              "Urgent takedowns (unlawful content on court/government order)",
              "As directed, typically within 36 hours",
            ],
          ]}
        />
      </PolicySection>

      <PolicySection title="4. Escalation path">
        <PolicyList
          items={[
            <>
              <strong>Step 1</strong> — Customer support resolves most issues within 72 hours.
            </>,
            <>
              <strong>Step 2</strong> — Unresolved or unsatisfactory outcomes escalate to the
              Grievance Officer using your ticket number.
            </>,
            <>
              <strong>Step 3</strong> — Nodal escalation: {COMPANY.nodalOfficer.name},{" "}
              {COMPANY.nodalOfficer.designation} ({COMPANY.nodalOfficer.email}) coordinates with
              consumer-protection authorities where required.
            </>,
            <>
              <strong>Beyond us</strong> — you may at any time approach the National Consumer
              Helpline (1915 / consumerhelpline.gov.in), the appropriate Consumer Commission under
              the Consumer Protection Act, 2019, or — for privacy matters — the Data Protection
              Board of India.
            </>,
          ]}
        />
      </PolicySection>

      <PolicySection title="5. Privacy grievances">
        <p>
          Complaints about personal data are additionally handled per the Privacy Policy by our Data
          Protection Officer ({COMPANY.dpo.email}) within the same acknowledgment SLA.
        </p>
      </PolicySection>

      <CounselNote />
    </div>
  );
}
