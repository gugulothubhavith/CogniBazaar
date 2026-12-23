import { legalFacts } from "./legal-facts";
import type { PolicyContentProps } from "./policies";
import { CounselNote, PolicyList, PolicySection } from "./policy-ui";

export function TermsContent({ company }: PolicyContentProps) {
  const COMPANY = legalFacts(company);
  return (
    <div className="space-y-8">
      <PolicySection title="1. Who we are & acceptance">
        <p>
          {COMPANY.brand} is an online marketplace operated by {COMPANY.legalName} (CIN:{" "}
          {COMPANY.cin}), with its registered office at {COMPANY.registeredAddress} (&ldquo;
          {COMPANY.brand}&rdquo;, &ldquo;we&rdquo;, &ldquo;us&rdquo;). By creating an account,
          browsing, or transacting on the platform you agree to these Terms of Use, the Privacy
          Policy, and every policy referenced from the Legal hub. If you do not agree, do not use
          the platform.
        </p>
        <p>
          You must be at least 18 years old to transact. Users below 18 may use the platform only
          through a parent or guardian who accepts these Terms on their behalf.
        </p>
      </PolicySection>

      <PolicySection title="2. Marketplace role">
        <p>
          {COMPANY.brand} operates as a marketplace e-commerce entity under the Consumer Protection
          (E-Commerce) Rules, 2020. Products are listed and sold by independent sellers who are
          responsible for their listings, product quality, statutory warranties, and after-sales
          obligations. We provide the technology platform, payment collection, and dispute
          facilitation. Where {COMPANY.brand} itself is the seller of record, that is stated on the
          product page and invoice.
        </p>
      </PolicySection>

      <PolicySection title="3. Your account">
        <PolicyList
          items={[
            "Provide accurate registration information and keep it current. New accounts must verify their email with a one-time code before first use.",
            "Keep your credentials confidential; you are responsible for all activity under your account.",
            "One person, one account, unless we approve otherwise in writing.",
            "We may suspend or terminate accounts for breach of these Terms, fraud, abuse, or legal requirement — with notice where the law requires it.",
          ]}
        />
      </PolicySection>

      <PolicySection title="4. Orders, pricing & payments">
        <p>
          All prices are in Indian Rupees (₹) and inclusive of GST unless stated otherwise. An order
          is accepted when payment is confirmed and the order appears in your Orders page. We may
          cancel and fully refund orders affected by obvious pricing or availability errors before
          dispatch. Payments are processed by RBI-regulated, PCI-DSS-compliant providers; we never
          store full card numbers. A small platform fee, shown at checkout before you pay, applies
          to each order. A GST tax invoice is issued for every delivered order and can be downloaded
          from your Orders page.
        </p>
      </PolicySection>

      <PolicySection title="5. Fair-practice commitments">
        <p>In line with the Consumer Protection (E-Commerce) Rules, 2020, we commit that:</p>
        <PolicyList
          items={[
            "We do not use dark patterns — no false urgency, forced opt-ins, hidden charges, or subscription traps.",
            "We do not publish or knowingly permit fake or paid-for reviews; reviews are tied to verified purchases and manipulation leads to removal and account action.",
            "Search rankings and any sponsored placements are clearly identified as such.",
            "Sellers must display country of origin and mandatory declarations under the Legal Metrology (Packaged Commodities) Rules on their listings.",
          ]}
        />
      </PolicySection>

      <PolicySection title="6. Acceptable use & prohibited items">
        <p>
          You may not list, sell, buy, or attempt to procure illegal, counterfeit, hazardous, or
          restricted goods; infringe intellectual-property rights; post unlawful, defamatory, or
          deceptive content; manipulate ratings or reviews; scrape, reverse-engineer, overload, or
          disrupt the platform; or use it to harm others. We may remove content, withhold
          settlements connected to fraud, and report serious violations to authorities.
        </p>
      </PolicySection>

      <PolicySection title="7. Intellectual property">
        <p>
          The {COMPANY.brand} name, logo, design, and software are owned by {COMPANY.legalName} and
          protected by law. Product trademarks belong to their respective owners. Content you submit
          (reviews, images, questions) remains yours; you grant us a non-exclusive, royalty-free
          licence to display it on the platform and in platform marketing.
        </p>
      </PolicySection>

      <PolicySection title="8. Disclaimers & liability">
        <p>
          The platform is provided &ldquo;as is&rdquo;. To the maximum extent permitted by law,{" "}
          {COMPANY.brand} is not liable for indirect or consequential losses, and our aggregate
          liability for any claim is limited to the value of the order giving rise to it. Nothing in
          these Terms limits liability that cannot be limited under Indian law, including under the
          Consumer Protection Act, 2019.
        </p>
      </PolicySection>

      <PolicySection title="9. Grievances & disputes">
        <p>
          Complaints are acknowledged within 48 hours and resolved within one month through our
          Grievance Redressal mechanism — see the Grievance Redressal page for the officer&rsquo;s
          contact details and escalation path. These Terms are governed by the laws of India; courts
          at {COMPANY.jurisdiction} have exclusive jurisdiction, without limiting your rights under
          consumer-protection law to approach the appropriate consumer commission.
        </p>
      </PolicySection>

      <PolicySection title="10. Changes & contact">
        <p>
          We may update these Terms; material changes are notified in-app or by email at least 7
          days before they take effect, and continued use constitutes acceptance. Questions:{" "}
          <strong>{COMPANY.legalEmail}</strong> or customer care at{" "}
          <strong>{COMPANY.customerCarePhone}</strong> ({COMPANY.customerCareHours}).
        </p>
      </PolicySection>

      <CounselNote />
    </div>
  );
}
