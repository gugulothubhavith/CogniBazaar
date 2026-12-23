"use client";

import { Cookie, Settings2, X } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Switch } from "@/components/ui/switch";
import { API } from "@/lib/api";
import {
  ALL_ON,
  type ConsentCategory,
  type ConsentChoices,
  ESSENTIAL_ONLY,
  anonId,
  getConsent,
  initConsent,
  setConsent,
} from "@/lib/consent";

/**
 * Cookie consent.
 *
 * The previous banner offered a binary accept/reject, stored the answer in
 * localStorage, and gated nothing — no script ever actually checked it. This
 * one has per-category control, records the decision server-side so it can be
 * demonstrated later, and drives real gating through `lib/consent.ts`.
 *
 * Accept and reject carry equal weight deliberately: a prominent "Accept all"
 * beside a buried "Manage" is the dark pattern regulators specifically call out.
 *
 * Two surfaces, not one. The first-run prompt is a compact banner that leaves
 * the page usable; the preference centre is a real dialog. Previously both were
 * the same bottom strip, which meant three equal-width buttons sharing a phone's
 * width — "Reject non-essential" wrapped onto four lines inside a 105px column —
 * and a category list that could grow past the viewport with no way to scroll it.
 */

type CategoryInfo = {
  key: ConsentCategory;
  label: string;
  description: string;
  required: boolean;
  examples: string[];
};

type Policy = {
  version: number;
  regime: "opt_in" | "opt_out";
  country: string | null;
  categories: CategoryInfo[];
  defaults: ConsentChoices;
  explanation: string;
};

/** Opens the preference centre from anywhere (the footer link dispatches this). */
export const OPEN_CONSENT_EVENT = "cb:open-cookie-preferences";

export function CookieConsent() {
  const [policy, setPolicy] = useState<Policy | null>(null);
  const [open, setOpen] = useState(false);
  const [customising, setCustomising] = useState(false);
  const [draft, setDraft] = useState<ConsentChoices>(ESSENTIAL_ONLY);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const existing = initConsent();

    fetch(`${API}/api/consent/policy`)
      .then((r) => (r.ok ? r.json() : null))
      .then((p: Policy | null) => {
        if (!p) return;
        setPolicy(p);
        // A decision taken against an older policy version is not a decision
        // about this one, so the banner comes back.
        const stale = existing.choices !== null && existing.version !== p.version;
        setDraft(existing.choices && !stale ? existing.choices : p.defaults);
        if (existing.choices === null || stale) setOpen(true);
      })
      .catch(() => {
        // API unreachable: still ask, defaulting to essentials only rather than
        // assuming consent we cannot record.
        setOpen(getConsent().choices === null);
      });
  }, []);

  // The footer's "Cookie preferences" link reopens this.
  useEffect(() => {
    const reopen = () => {
      // Reopening from the footer must show the visitor's current choices, not
      // whatever draft a half-finished earlier visit left behind.
      const current = getConsent().choices;
      setDraft(current ?? policy?.defaults ?? ESSENTIAL_ONLY);
      setCustomising(true);
      setOpen(true);
    };
    window.addEventListener(OPEN_CONSENT_EVENT, reopen);
    return () => window.removeEventListener(OPEN_CONSENT_EVENT, reopen);
  }, [policy]);

  // The preference centre is genuinely modal, so it takes the page's scroll and
  // answers Escape. The first-run banner deliberately does neither — it must not
  // hold the page hostage before a choice is made.
  const dismiss = useCallback(() => {
    setOpen(false);
    setCustomising(false);
  }, []);

  useEffect(() => {
    if (!open || !customising) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") dismiss();
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      document.removeEventListener("keydown", onKey);
    };
  }, [open, customising, dismiss]);

  async function decide(method: "accept_all" | "reject_all" | "custom", choices: ConsentChoices) {
    setSaving(true);
    // Applied locally first so gating takes effect immediately — a visitor who
    // rejects should not have analytics running while a request is in flight.
    setConsent({ choices, version: policy?.version ?? 0, regime: policy?.regime ?? null });
    setOpen(false);
    setCustomising(false);

    try {
      await fetch(`${API}/api/consent`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        // Credentials included so a signed-in visitor's record attaches to
        // their account rather than only to the anonymous id.
        credentials: "include",
        body: JSON.stringify({ method, choices, anonId: anonId() }),
      });
    } catch {
      // The local decision stands; the server copy is retried on the next
      // change. Failing to record must never mean failing to honour.
    } finally {
      setSaving(false);
    }
  }

  if (!open) return null;

  const categories = policy?.categories ?? [];

  // ── Preference centre ───────────────────────────────────────────────────
  // Bottom sheet on a phone, centred dialog from `sm` up. The category list
  // scrolls inside a bounded body so the actions are always reachable.
  if (customising) {
    return (
      <div className="fixed inset-0 z-[70] flex items-end justify-center sm:items-center sm:p-6">
        <button
          type="button"
          tabIndex={-1}
          aria-hidden
          onClick={dismiss}
          className="absolute inset-0 cursor-default bg-black/60 animate-in fade-in duration-200"
        />
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="cookie-title"
          // The entrance is per-breakpoint. Below `sm` this is a bottom sheet and
          // rises from the edge it is attached to; from `sm` it is a centred
          // dialog, so the slide is cancelled (`slide-in-from-bottom-0`) and it
          // just scales in. Leaving the slide on at desktop would animate a
          // centred dialog up through a full screen height — and if the
          // animation never runs, the element rests a whole dialog-height below
          // the fold instead of merely 5% small.
          className="relative flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl border border-border bg-card shadow-2xl animate-in slide-in-from-bottom duration-200 sm:max-h-[85vh] sm:rounded-3xl sm:slide-in-from-bottom-0 sm:zoom-in-95"
        >
          <div className="flex items-start gap-3 border-b border-border p-5">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/15 text-primary">
              <Cookie className="size-5" />
            </span>
            <div className="min-w-0 flex-1">
              <h2 id="cookie-title" className="font-display text-lg font-bold">
                Cookie preferences
              </h2>
              <p className="mt-0.5 text-sm text-muted-foreground">
                Choose what runs. You can change this any time.
              </p>
            </div>
            <button
              type="button"
              onClick={dismiss}
              aria-label="Close without saving"
              className="-mr-1 -mt-1 grid size-9 shrink-0 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
            >
              <X className="size-5" />
            </button>
          </div>

          <div className="min-h-0 flex-1 space-y-2.5 overflow-y-auto overscroll-contain p-5">
            {categories.map((c) => (
              <div
                key={c.key}
                className="rounded-2xl border border-border bg-background/60 p-4 transition-colors hover:border-primary/30"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2 font-semibold">
                      {c.label}
                      {c.required && (
                        <span className="rounded-md bg-secondary px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground">
                          Always on
                        </span>
                      )}
                    </p>
                    <p className="mt-1 text-sm text-muted-foreground">{c.description}</p>
                  </div>
                  <Switch
                    checked={c.required || draft[c.key]}
                    disabled={c.required}
                    onChange={(v) => setDraft((d) => ({ ...d, [c.key]: v }))}
                    label={c.label}
                  />
                </div>
                {c.examples.length > 0 && (
                  <ul className="mt-3 flex flex-wrap gap-1.5 border-t border-border/70 pt-3">
                    {c.examples.map((ex) => (
                      <li
                        key={ex}
                        className="rounded-md bg-secondary/70 px-2 py-0.5 text-[11px] text-muted-foreground"
                      >
                        {ex}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
            {categories.length === 0 && (
              <p className="py-6 text-center text-sm text-muted-foreground">
                Cookie categories are unavailable right now. Only essential cookies are running.
              </p>
            )}
          </div>

          <div className="space-y-2 border-t border-border bg-card p-5 pb-[calc(env(safe-area-inset-bottom)+1.25rem)]">
            <button
              type="button"
              disabled={saving}
              onClick={() => decide("custom", { ...draft, essential: true })}
              className="min-h-11 w-full rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-60"
            >
              Save my choices
            </button>
            <div className="grid grid-cols-2 gap-2">
              <ConsentButton onClick={() => decide("reject_all", ESSENTIAL_ONLY)} disabled={saving}>
                Reject all
              </ConsentButton>
              <ConsentButton onClick={() => decide("accept_all", ALL_ON)} disabled={saving}>
                Accept all
              </ConsentButton>
            </div>
            <PolicyLinks className="pt-1 text-center" />
          </div>
        </div>
      </div>
    );
  }

  // ── First-run banner ────────────────────────────────────────────────────
  // Not aria-modal: it does not cover the page and must not claim to.
  return (
    <div
      role="region"
      aria-label="Cookie choices"
      className="fixed inset-x-0 bottom-0 z-[60] p-3 sm:p-4"
    >
      <div className="container max-w-4xl rounded-2xl border border-border bg-card/95 p-4 shadow-2xl backdrop-blur-md sm:p-5">
        <div className="flex items-start gap-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary/15 text-primary">
            <Cookie className="size-5" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="font-display text-base font-bold sm:text-lg">Your cookie choices</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {policy?.explanation ?? "Nothing beyond the essentials runs until you choose."}
            </p>
            <PolicyLinks className="mt-1.5" />
          </div>
          {/* Dismiss is not a decision — it reopens next visit rather than
              recording a silent "accept", which dismissal must never mean. */}
          <button
            type="button"
            onClick={dismiss}
            aria-label="Close without choosing"
            className="-mr-1 -mt-1 grid size-9 shrink-0 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
          >
            <X className="size-4" />
          </button>
        </div>

        {/* Stacked and full-width on a phone, inline from `sm`. Reject sits
            first and is styled identically to accept: refusing must be no
            harder than agreeing. */}
        <div className="mt-4 grid gap-2 sm:flex sm:justify-end">
          <ConsentButton onClick={() => decide("reject_all", ESSENTIAL_ONLY)} disabled={saving}>
            Reject non-essential
          </ConsentButton>
          <ConsentButton onClick={() => decide("accept_all", ALL_ON)} disabled={saving}>
            Accept all
          </ConsentButton>
          <button
            type="button"
            onClick={() => setCustomising(true)}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-5 text-sm font-semibold text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
          >
            <Settings2 className="size-4" /> Customise
          </button>
        </div>

        {policy?.country && (
          <p className="mt-3 text-xs text-muted-foreground">
            Defaults shown for {policy.country}. You can change these any time from the footer.
          </p>
        )}
      </div>
    </div>
  );
}

/**
 * Accept and reject share one component so they cannot drift apart visually —
 * equal prominence is the compliance requirement, not a style preference.
 */
function ConsentButton({
  onClick,
  disabled,
  children,
}: {
  onClick: () => void;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className="inline-flex min-h-11 items-center justify-center whitespace-nowrap rounded-xl border border-border px-5 text-sm font-semibold transition-colors hover:bg-secondary disabled:opacity-60"
    >
      {children}
    </button>
  );
}

function PolicyLinks({ className }: { className?: string }) {
  return (
    <p className={className}>
      <Link
        href="/legal/cookies"
        className="text-xs text-muted-foreground underline underline-offset-2 hover:text-foreground"
      >
        Cookie policy
      </Link>
      <span className="px-2 text-xs text-muted-foreground/50">·</span>
      <Link
        href="/legal/privacy"
        className="text-xs text-muted-foreground underline underline-offset-2 hover:text-foreground"
      >
        Privacy policy
      </Link>
    </p>
  );
}

/** Footer entry point: reopens the preference centre after a decision. */
export function CookiePreferencesLink({ className }: { className?: string }) {
  return (
    <button
      type="button"
      className={className}
      onClick={() => window.dispatchEvent(new Event(OPEN_CONSENT_EVENT))}
    >
      Cookie preferences
    </button>
  );
}
