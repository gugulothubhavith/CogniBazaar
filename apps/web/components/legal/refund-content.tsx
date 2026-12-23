import { legalFacts } from "./legal-facts";
import type { PolicyContentProps } from "./policies";
import { CounselNote, PolicyList, PolicySection, PolicyTable } from "./policy-ui";

export function RefundContent({ company }: PolicyContentProps) {
  const COMPANY = legalFacts(company);
  return (
    <div className="space-y-8">
      <PolicySection title="1. Cancellations">
        <PolicyList
          items={[
            <>
              <strong>Before dispatch</strong> — cancel free of charge from Account → Orders. The
              full amount, including the platform fee, is refunded.
            </>,
            <>
              <strong>After dispatch</strong> — the order can no longer be cancelled; refuse the
              package at the door or use the return flow after delivery. Return shipping is free
              when the item is eligible for return.
            </>,
            <>
              <strong>Seller / platform cancellation</strong> — if a seller cannot fulfil your order
              or it fails our quality checks, we cancel it proactively and refund in full.
            </>,
          ]}
        />
      </PolicySection>

      <PolicySection title="2. Returns">
        <p>
          Most items qualify for a <strong>7-day easy return</strong> from the date of delivery,
          provided they are unused, undamaged, and in original packaging with all tags, accessories,
          and freebies. Categories that cannot be returned for hygiene or safety reasons
          (perishables, innerwear, personal-care items opened from seal, customised products) are
          marked non-returnable on the product page before you buy.
        </p>
        <p>
          Returns are picked up from your address. Items are quality-checked at pickup or at the
          warehouse; returns that fail the check (signs of use, missing parts, different item sent
          back) are reshipped to you and the refund is declined with photographic evidence shared
          through your ticket.
        </p>
      </PolicySection>

      <PolicySection title="3. Refund timelines">
        <PolicyTable
          head={["Payment method", "Refund route", "Timeline after quality check"]}
          rows={[
            ["UPI / wallets", "Original instrument", "2–4 business days"],
            ["Credit / debit cards", "Original instrument", "5–7 business days"],
            ["Net banking", "Original instrument", "5–7 business days"],
            [
              "Cash on delivery (discontinued — historic orders only)",
              "Bank transfer to the account you register in the refund form",
              "5–7 business days after bank details are verified",
            ],
          ]}
        />
        <p>
          If a prepaid payment is debited but the order fails, the amount is auto-reversed by the
          payment gateway within 5–7 business days; if it isn&rsquo;t, raise a ticket and we will
          trace the transaction with the gateway.
        </p>
      </PolicySection>

      <PolicySection title="4. What is refunded">
        <PolicyList
          items={[
            "Item price and GST — always refunded on approved returns.",
            "Delivery charge and platform fee — refunded when the return or cancellation is due to our or the seller's error (wrong, damaged, defective, or not-as-described item), and on pre-dispatch cancellations.",
            "Exchanges — where offered on the product page, an exchange ships after the original item passes pickup verification.",
          ]}
        />
      </PolicySection>

      <PolicySection title="5. Damaged, defective or wrong items">
        <p>
          Report damaged, defective, or wrong items within 48 hours of delivery from Account →
          Orders → Help with photos of the product and packaging. These returns are always free,
          refunded in full including fees, and prioritised for pickup within 2 business days.
        </p>
      </PolicySection>

      <PolicySection title="6. Escalation">
        <p>
          If a refund breaches the timelines above, escalate to our Grievance Officer (see the
          Grievance Redressal page). Complaints are acknowledged within 48 hours and resolved within
          one month. Nothing in this policy limits your remedies under the Consumer Protection Act,
          2019. Contact: {COMPANY.supportEmail} · {COMPANY.customerCarePhone} (
          {COMPANY.customerCareHours}).
        </p>
      </PolicySection>

      <CounselNote />
    </div>
  );
}
