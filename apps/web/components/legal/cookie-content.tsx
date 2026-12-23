import { CookiePreferencesLink } from "@/components/site/cookie-consent";
import type { PolicyContentProps } from "./policies";
import { PolicyList, PolicySection, PolicyTable } from "./policy-ui";

/**
 * Cookie policy.
 *
 * Names the actual categories the consent banner offers, so the policy and the
 * control agree. A policy describing categories the UI doesn't have — or
 * omitting ones it does — is the most common way these two drift apart.
 */
export function CookieContent({ company }: PolicyContentProps) {
  const privacyEmail = company.contacts.privacyEmail || company.contacts.supportEmail;

  return (
    <>
      <PolicySection title="What this covers">
        <p>
          Cookies are small files a site stores in your browser. This policy covers those, plus the
          equivalent technologies — local storage, session storage and pixels — because they raise
          the same questions and we treat them the same way.
        </p>
        <p className="mt-3">
          You can change your mind at any time:{" "}
          <CookiePreferencesLink className="font-medium underline hover:text-foreground" />.
        </p>
      </PolicySection>

      <PolicySection title="The four categories">
        <PolicyTable
          head={["Category", "What it does", "Can you switch it off?"]}
          rows={[
            [
              "Essential",
              "Keeps you signed in, remembers your cart, and blocks fraudulent and automated requests.",
              "No — without these the site cannot function.",
            ],
            [
              "Functional",
              "Remembers preferences you set: light or dark theme, language, recently viewed products.",
              "Yes.",
            ],
            [
              "Analytics",
              "Tells us which pages get used and where people get stuck. Aggregated; not used to identify you.",
              "Yes.",
            ],
            [
              "Marketing",
              "Shows relevant offers and measures whether an advert led to a purchase. This is the category that involves sharing data with advertising partners.",
              "Yes — and it is never on unless you turn it on.",
            ],
          ]}
        />
      </PolicySection>

      <PolicySection title="What runs before you choose">
        <p>
          It depends where you are, because the law differs:
        </p>
        <PolicyList
          items={[
            "European Economic Area, United Kingdom, Switzerland, India, Brazil and Canada — nothing beyond the essentials runs until you tell us it can.",
            "United States — analytics runs by default, and you can switch it off here at any time. Marketing still requires your explicit agreement.",
            "Anywhere we cannot determine — we apply the stricter rule and ask first.",
          ]}
        />
        <p className="mt-3">
          Marketing cookies are never enabled by default in any region. Sharing data for advertising
          is the thing people most want to refuse, so we do not assume it.
        </p>
      </PolicySection>

      <PolicySection title="How we record your choice">
        <p>
          When you make a choice we store what you chose, when you chose it, and which version of
          this policy was in force. We keep the IP address and browser the choice came from, because
          a consent record without an origin is not evidence of anything.
        </p>
        <p className="mt-3">
          Each decision is stored as a new record rather than overwriting the last, so the history
          of what you agreed to stays intact. If you sign in after choosing while signed out, your
          earlier choice carries over — we will not ask you the same question twice.
        </p>
      </PolicySection>

      <PolicySection title="When we will ask again">
        <p>
          If we add a category, or materially change what an existing one does, your previous answer
          no longer describes what you would be agreeing to. The banner returns and we ask afresh.
          Routine changes — a new analytics tool inside the same category, for example — do not
          trigger this.
        </p>
      </PolicySection>

      <PolicySection title="Managing cookies in your browser">
        <p>
          Every major browser lets you block or delete cookies in its settings. Blocking essential
          cookies will break sign-in and the cart; that is a limitation of how the web works, not a
          choice we have made.
        </p>
        <p className="mt-3">
          We also honour Global Privacy Control. If your browser sends a GPC signal, we treat it as
          an opt-out of marketing without you needing to interact with the banner.
        </p>
      </PolicySection>

      <PolicySection title="Questions">
        <p>
          Write to{" "}
          <a href={`mailto:${privacyEmail}`} className="underline hover:text-foreground">
            {privacyEmail}
          </a>
          . If you want to know exactly what we hold about you, the{" "}
          <a href="/account/privacy" className="underline hover:text-foreground">
            privacy centre
          </a>{" "}
          in your account will export it.
        </p>
      </PolicySection>
    </>
  );
}
