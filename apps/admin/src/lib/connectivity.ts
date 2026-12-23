import { useSyncExternalStore } from "react";
import {
  type ConnectivityState,
  PROBE_TIMEOUT_MS,
  nextProbeDelay,
  resolveState,
} from "@cognibazaar/ui";
import { API_BASE } from "./api-base";

/**
 * Connectivity state for the admin control plane.
 *
 * The rules are shared with the storefront (`@cognibazaar/ui`); this module owns
 * only the browser wiring. The admin arguably needs the gate more: a storefront
 * visitor who goes offline loses a page load, whereas an operator halfway
 * through editing the company registry or approving a payout loses work and — if
 * the request half-succeeded — has no way to tell what landed.
 */

const CHANGED_EVENT = "cb-admin-connectivity";

let browserOnline = true;
let apiReachable: boolean | null = null;
let consecutiveFailures = 0;
let timer: ReturnType<typeof setTimeout> | null = null;
let started = false;
let subscribers = 0;
let snapshot: ConnectivityState = "checking";

function recompute() {
  const next = resolveState({ browserOnline, apiReachable, consecutiveFailures });
  if (next === snapshot) return;
  snapshot = next;
  window.dispatchEvent(new Event(CHANGED_EVENT));
}

async function probe(): Promise<boolean> {
  try {
    // Liveness, not readiness: no database work, and exempt from rate limiting.
    const res = await fetch(`${API_BASE}/health/live`, {
      cache: "no-store",
      signal: AbortSignal.timeout(PROBE_TIMEOUT_MS),
    });
    return res.ok;
  } catch {
    return false;
  }
}

async function runProbe() {
  if (!browserOnline) {
    apiReachable = false;
    recompute();
    schedule();
    return;
  }
  const ok = await probe();
  apiReachable = ok;
  consecutiveFailures = ok ? 0 : consecutiveFailures + 1;
  recompute();
  schedule();
}

function schedule() {
  if (timer) clearTimeout(timer);
  if (subscribers === 0) {
    timer = null;
    return;
  }
  timer = setTimeout(runProbe, nextProbeDelay(consecutiveFailures));
}

function onOnline() {
  browserOnline = true;
  consecutiveFailures = 0;
  recompute();
  void runProbe();
}

function onOffline() {
  browserOnline = false;
  apiReachable = false;
  recompute();
  schedule();
}

function onVisibility() {
  if (document.visibilityState === "visible") void runProbe();
}

function start() {
  if (started) return;
  started = true;
  browserOnline = navigator.onLine;
  window.addEventListener("online", onOnline);
  window.addEventListener("offline", onOffline);
  document.addEventListener("visibilitychange", onVisibility);
  void runProbe();
}

function subscribe(onChange: () => void): () => void {
  subscribers += 1;
  start();
  if (!timer) schedule();
  window.addEventListener(CHANGED_EVENT, onChange);
  return () => {
    subscribers -= 1;
    window.removeEventListener(CHANGED_EVENT, onChange);
    if (subscribers === 0 && timer) {
      clearTimeout(timer);
      timer = null;
    }
  };
}

const getSnapshot = () => snapshot;

export function useConnectivity(): ConnectivityState {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

/** True when writes should be refused. */
export function useIsOffline(): boolean {
  return useConnectivity() === "offline";
}

/** Non-reactive read, for imperative code such as the API client. */
export function currentConnectivity(): ConnectivityState {
  return snapshot;
}

/** Called by the API client when a request dies at the network layer. */
export function reportNetworkFailure() {
  apiReachable = false;
  // Increments rather than clamping to 1, so repeated request failures can reach
  // OFFLINE_AFTER_FAILURES on their own instead of waiting for the heartbeat.
  consecutiveFailures += 1;
  recompute();
  schedule();
}

/** Force an immediate probe — the "Try again" button. */
export async function recheckConnectivity(): Promise<ConnectivityState> {
  browserOnline = navigator.onLine;
  await runProbe();
  return snapshot;
}
