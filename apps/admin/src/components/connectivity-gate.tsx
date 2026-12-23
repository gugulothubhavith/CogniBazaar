import { Loader2, RefreshCw, WifiOff } from "lucide-react";
import { useState } from "react";
import { recheckConnectivity, useConnectivity } from "../lib/connectivity";

/**
 * The admin offline screen.
 *
 * Blocks the whole control plane rather than letting an operator keep editing
 * against a dead API. Every panel here is a live read of server state, so a
 * disconnected admin is showing a snapshot of the past while presenting it as
 * current — and a half-sent mutation (a payout release, a seller approval) is
 * genuinely dangerous, because nobody can tell afterwards whether it applied.
 */
export function ConnectivityGate() {
  const state = useConnectivity();
  const [retrying, setRetrying] = useState(false);

  async function retry() {
    setRetrying(true);
    try {
      await recheckConnectivity();
    } finally {
      setRetrying(false);
    }
  }

  // Nothing during "checking" — the first probe takes a moment, and a single
  // failed probe (an API restart, a deploy) is held at "checking" by
  // resolveState rather than reported as an outage.
  if (state !== "offline") return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-6 right-6 z-[200] max-w-sm rounded-xl border border-amber-500/30 bg-amber-950/95 p-4 shadow-2xl backdrop-blur-md"
    >
      <div className="flex items-start gap-3">
        <WifiOff className="mt-0.5 size-5 shrink-0 text-amber-400" />
        <div className="min-w-0">
          <p className="font-semibold text-amber-50">Connection lost</p>
          {/* A banner, not a modal. Panels already on screen still hold readable
              data, and an operator who wanted to read a figure should not have it
              covered up. Writes are refused in the API client instead, which is
              the part that actually prevents damage — a payout release sent into
              an outage cannot be confirmed either way. */}
          <p className="mt-1 text-sm leading-relaxed text-amber-100/80">
            Panels are showing the last values received. Changes will not be sent until the API is
            reachable again.
          </p>
          <div className="mt-3 flex items-center gap-3">
            <button
              type="button"
              onClick={retry}
              disabled={retrying}
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-400/15 px-3 py-1.5 text-sm font-medium text-amber-100 transition-colors hover:bg-amber-400/25 disabled:opacity-60"
            >
              {retrying ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <RefreshCw className="size-3.5" />
              )}
              {retrying ? "Checking…" : "Try again"}
            </button>
            <span className="text-xs text-amber-100/60">Retrying automatically.</span>
          </div>
        </div>
      </div>
    </div>
  );
}
