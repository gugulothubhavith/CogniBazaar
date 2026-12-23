import type { CompanyProfile } from "@/lib/data/company";
import { PolicyList, PolicySection, PolicyTable } from "./policy-ui";

/**
 * Data-protection rights by jurisdiction.
 *
 * The privacy policy described only India's DPDP Act, which is accurate for
 * Indian shoppers and silent for everyone else — and silence is not a defence
 * under GDPR. Each regime gets its own section naming the rights it actually
 * grants, rather than one blurred paragraph claiming to satisfy all of them.
 *
 * Contact details come from the company registry, so a change of officer is a
 * settings edit rather than a code change.
 */
export function RegionalRights({ company }: { company: CompanyProfile }) {
  const privacy = company.contacts.privacyEmail || company.contacts.supportEmail;
  const dpo = company.contacts.dpoEmail || privacy;
  const grievance = company.contacts.grievanceEmail || privacy;

  return (
    <>
      <PolicySection title="Where you are changes what you can ask for">
        <p>
          Data-protection law differs by country, and so do your rights. The sections below set out
          what you can require of us under each regime. Where a right exists in your jurisdiction we
          will honour it — you do not need to cite the statute, just ask.
        </p>
        <p className="mt-3">
          Every request goes to{" "}
          <a href={`mailto:${privacy}`} className="underline hover:text-foreground">
            {privacy}
          </a>
          , or you can export and delete your own data directly from{" "}
          <a href="/account/privacy" className="underline hover:text-foreground">
            your privacy centre
          </a>{" "}
          without asking anyone.
        </p>
      </PolicySection>

      <PolicySection title="European Economic Area and United Kingdom (GDPR / UK-GDPR)">
        <p>
          We process personal data on one of four lawful bases, never on a vaguer one:
        </p>
        <PolicyTable
          head={["What we do", "Lawful basis"]}
          rows={[
            ["Take and fulfil your order, handle returns and refunds", "Performance of a contract"],
            ["Keep tax invoices and transaction records", "Legal obligation"],
            ["Detect fraud, prevent abuse, secure the platform", "Legitimate interests"],
            ["Marketing email, analytics and advertising cookies", "Consent, which you can withdraw at any time"],
          ]}
        />
        <p className="mt-4">Your rights, exercisable free of charge and answered within one month:</p>
        <PolicyList
          items={[
            "Access — a copy of the personal data we hold about you.",
            "Rectification — correction of anything inaccurate.",
            "Erasure — deletion, except where tax law requires us to retain invoice records.",
            "Restriction — a pause on processing while a dispute is resolved.",
            "Portability — your data in a structured, machine-readable format.",
            "Objection — to processing based on legitimate interests, and absolutely to direct marketing.",
            "Withdrawal of consent — at any time, without affecting what was lawful before you withdrew it.",
            "Not to be subject to a solely automated decision with legal or similarly significant effect.",
          ]}
        />
        <p className="mt-4">
          <strong>International transfers.</strong> Our infrastructure is operated from India. Where
          personal data leaves the EEA or the UK we rely on the European Commission's Standard
          Contractual Clauses, and the UK Addendum for UK transfers, together with a transfer risk
          assessment. A copy of the clauses is available on request.
        </p>
        <p className="mt-3">
          You have the right to lodge a complaint with your national supervisory authority, or with
          the UK Information Commissioner's Office. We would rather you came to us first at{" "}
          <a href={`mailto:${dpo}`} className="underline hover:text-foreground">
            {dpo}
          </a>
          , but that right is yours regardless.
        </p>
      </PolicySection>

      <PolicySection title="California and other US states (CCPA / CPRA)">
        <p>
          <strong>Notice at collection.</strong> We collect identifiers, commercial information
          (what you bought), internet activity, and approximate location, for the purposes described
          in this policy. We retain each category only as long as needed for those purposes, and for
          invoices as long as tax law requires.
        </p>
        <p className="mt-3">
          <strong>We do not sell your personal information</strong>, and we do not share it for
          cross-context behavioural advertising unless you switch marketing cookies on. That control
          sits in the footer under Cookie preferences, and it is off by default.
        </p>
        <p className="mt-3">Your rights:</p>
        <PolicyList
          items={[
            "Know what we collect, use, disclose and retain, and why.",
            "Delete personal information we hold, subject to legal retention.",
            "Correct inaccurate personal information.",
            "Opt out of sale or sharing — already the default here, and reversible at any time.",
            "Limit the use of sensitive personal information. We do not use it for inference or profiling.",
            "Non-discrimination — exercising any of these will not change your prices or service.",
          ]}
        />
        <p className="mt-4">
          We honour the Global Privacy Control signal. If your browser sends one, we treat it as an
          opt-out of sale and sharing without you needing to do anything else. Authorised agents may
          submit requests on your behalf with written proof of authorisation.
        </p>
      </PolicySection>

      <PolicySection title="India (DPDP Act, 2023 and IT Rules)">
        <p>
          We act as a Data Fiduciary under the Digital Personal Data Protection Act, 2023, and as an
          intermediary under the Information Technology Act, 2000 and the rules made under it. You
          may access and correct your data, withdraw consent, nominate someone to exercise your
          rights if you cannot, and raise a grievance.
        </p>
        <p className="mt-3">
          Grievances go to our Grievance Officer at{" "}
          <a href={`mailto:${grievance}`} className="underline hover:text-foreground">
            {grievance}
          </a>
          , acknowledged within 24 hours and resolved within 15 days as the IT Rules require. If you
          are unsatisfied you may approach the Data Protection Board of India.
        </p>
      </PolicySection>

      <PolicySection title="Brazil (LGPD)">
        <p>
          You may confirm whether we process your data, access it, correct it, anonymise or delete
          unnecessary data, port it to another provider, learn who we have shared it with, and
          withdraw consent. We will tell you the consequences of refusing consent before you decide,
          not afterwards. Requests go to the same address and are answered within 15 days.
        </p>
      </PolicySection>

      <PolicySection title="Canada (PIPEDA)">
        <p>
          We collect only what is reasonable for the purposes set out here, and we identify those
          purposes before or at the point of collection. You may access your personal information
          and challenge its accuracy. We do not rely on implied consent for marketing — that is
          always an explicit opt-in.
        </p>
        <p className="mt-3">
          You may complain to the Office of the Privacy Commissioner of Canada if our response does
          not satisfy you.
        </p>
      </PolicySection>

      <PolicySection title="Everywhere else">
        <p>
          If your country's law grants you a right not listed above, tell us and we will honour it
          where we lawfully can. Where we are unsure, we apply the stricter standard rather than the
          more convenient one.
        </p>
      </PolicySection>

      <PolicySection title="How we handle a request">
        <PolicyList
          items={[
            "We verify who you are first — usually by asking you to send the request from the email on the account. That is a safeguard for you, not an obstacle.",
            "We answer within the shortest period any applicable law requires, and tell you if we need longer and why.",
            "Requests are free. We only charge for a manifestly unfounded or repetitive one, and we would tell you before doing so.",
            "If we refuse, we say which exemption we are relying on and how to challenge it.",
          ]}
        />
      </PolicySection>
    </>
  );
}
