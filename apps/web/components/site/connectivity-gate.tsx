"use client";

import { Loader2, RefreshCw, WifiOff, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { recheckConnectivity, useConnectivity } from "@/lib/connectivity";

/**
 * Connection-lost notice.
 *
 * This used to be a full-screen modal that covered the whole storefront the
 * moment a probe failed. That was the wrong trade, for two reasons:
 *
 *  1. The page in front of the visitor is already rendered and still perfectly
 *     readable. Blanking it removes something useful and replaces it with
 *     nothing — a product page they were reading becomes an apology.
 *  2. It fired on blips. An API restart or a deploy is one failed probe, and a
 *     full-screen takeover for a two-second gap trains people to ignore the
 *     message entirely.
 *
 * So the notice is now a dismissible banner: reading keeps working, and the part
 * that actually matters — refusing writes so nobody double-submits an order they
 * cannot see the result of — is enforced in `apiFetch`, not by hiding the UI.
 * `resolveState` additionally holds off until two consecutive probes have failed.
 */
export function ConnectivityGate() {
  const t = useTranslations("offline");
  const state = useConnectivity();
  const [retrying, setRetrying] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  async function retry() {
    setRetrying(true);
    try {
      await recheckConnectivity();
    } finally {
      setRetrying(false);
    }
  }

  const offline = state === "offline";

  // Re-arm on recovery, so the next genuine outage is announced even if the
  // previous one was dismissed.
  if (!offline && dismissed) setDismissed(false);

  if (!offline || dismissed) {
    return (
      // Kept mounted so a screen reader hears the transition rather than having
      // the live region disappear mid-announcement.
      <div aria-live="polite" className="sr-only">
        {offline ? "" : t("restored")}
      </div>
    );
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-x-0 bottom-0 z-[70] border-t border-amber-500/30 bg-amber-950/95 backdrop-blur-md sm:inset-x-auto sm:bottom-6 sm:right-6 sm:max-w-md sm:rounded-2xl sm:border"
    >
      <div className="flex items-start gap-3 p-4">
        <WifiOff className="mt-0.5 size-5 shrink-0 text-amber-400" />
        <div className="min-w-0 flex-1">
          <p className="font-display font-semibold text-amber-50">{t("title")}</p>
          {/* Says what still works, rather than only what does not. */}
          <p className="mt-1 text-sm leading-relaxed text-amber-100/80">{t("bannerBody")}</p>
          <div className="mt-3 flex items-center gap-3">
            <button
              type="button"
              onClick={retry}
              disabled={retrying}
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-400/15 px-3 py-1.5 text-sm font-medium text-amber-100 transition-colors hover:bg-amber-400/25 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400 disabled:opacity-60"
            >
              {retrying ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <RefreshCw className="size-3.5" />
              )}
              {retrying ? t("checking") : t("retry")}
            </button>
            <span className="text-xs text-amber-100/60">{t("auto")}</span>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setDismissed(true)}
          aria-label={t("dismiss")}
          className="rounded-lg p-1 text-amber-100/60 transition-colors hover:bg-amber-400/15 hover:text-amber-50"
        >
          <X className="size-4" />
        </button>
      </div>
    </div>
  );
}
