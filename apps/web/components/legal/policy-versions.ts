/**
 * Version history for each policy.
 *
 * A policy page with no effective date and no history is unverifiable: nobody
 * can tell what they agreed to, or whether it has quietly changed since. Each
 * entry records when a version took effect and what actually changed, in plain
 * language rather than "various improvements".
 *
 * Append new entries at the top. Do not edit a published entry — that is the
 * one thing this structure exists to prevent.
 */

export type PolicyVersion = {
  /** ISO date the version took effect. */
  effective: string;
  version: string;
  /** What changed, for someone who read the previous version. */
  summary: string;
  /**
   * True when the change alters what someone is agreeing to, rather than
   * clarifying it. Material changes are announced and, for consent-based
   * processing, re-consented.
   */
  material: boolean;
};

export const POLICY_VERSIONS: Record<string, PolicyVersion[]> = {
  privacy: [
    {
      effective: "2026-08-17",
      version: "2.0",
      summary:
        "Added the rights available under GDPR and UK-GDPR, CCPA/CPRA, LGPD and PIPEDA, alongside the existing DPDP Act coverage. Set out our lawful basis for each processing activity and how international transfers are protected. Confirmed we do not sell personal information and that we honour Global Privacy Control.",
      material: true,
    },
    {
      effective: "2026-06-24",
      version: "1.0",
      summary: "First published, covering the Digital Personal Data Protection Act, 2023.",
      material: false,
    },
  ],
  cookies: [
    {
      effective: "2026-08-17",
      version: "2.0",
      summary:
        "Replaced the single accept/reject choice with four categories you control individually. Consent is now recorded with its date and the policy version, and defaults follow your region — nothing beyond the essentials runs in opt-in jurisdictions until you agree.",
      material: true,
    },
  ],
  terms: [
    {
      effective: "2026-06-24",
      version: "1.0",
      summary: "First published.",
      material: false,
    },
  ],
  "refund-cancellation": [
    {
      effective: "2026-08-10",
      version: "1.1",
      summary:
        "Removed cash on delivery, which is no longer offered, and replaced fixed delivery-date promises with the courier's own estimate.",
      material: true,
    },
    { effective: "2026-06-24", version: "1.0", summary: "First published.", material: false },
  ],
  shipping: [
    {
      effective: "2026-08-10",
      version: "1.1",
      summary:
        "Replaced same-day and next-day delivery claims with carrier-provided estimates. We do not operate our own fleet, so we no longer state timelines we cannot control.",
      material: true,
    },
    { effective: "2026-06-24", version: "1.0", summary: "First published.", material: false },
  ],
};

/** The version currently in force, or null for a policy with no recorded history. */
export function currentVersion(slug: string): PolicyVersion | null {
  return POLICY_VERSIONS[slug]?.[0] ?? null;
}

export function versionHistory(slug: string): PolicyVersion[] {
  return POLICY_VERSIONS[slug] ?? [];
}

/** Format an ISO date for display without depending on the visitor's locale. */
export function formatEffective(iso: string): string {
  const d = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}
