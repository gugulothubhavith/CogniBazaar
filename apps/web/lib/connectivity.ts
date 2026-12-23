"use client";

import { useSyncExternalStore } from "react";
import { API } from "@/lib/api-base";
import {
  type ConnectivityState,
  HEARTBEAT_MS,
  PROBE_TIMEOUT_MS,
  nextProbeDelay,
  resolveState,
} from "@/lib/connectivity-policy";

/**
 * Live connectivity state for the storefront.
 *
 * Read synchronously through `useSyncExternalStore` for the same reason
 * `useShoppingMode` is: a state that arrives one render late is a state the UI
 * has already acted on incorrectly — here it would mean a checkout button that
 * is briefly clickable during an outage.
 *
 * The decisions themselves are in `connectivity-policy.ts` and unit-tested;
 * this module only owns the browser wiring — event listeners, the probe timer
 * and the fetch.
 */

export type { ConnectivityState };

const CHANGED_EVENT = "cb-connectivity";

let browserOnline = true;
let apiReachable: boolean | null = null;
let consecutiveFailures = 0;
let timer: ReturnType<typeof setTimeout> | null = null;
let started = false;
let subscribers = 0;

/** Snapshot cached so `getSnapshot` returns a stable value between changes —
 *  returning a fresh object each call makes React loop forever. */
let snapshot: ConnectivityState = "checking";

function recompute() {
  const next = resolveState({ browserOnline, apiReachable, consecutiveFailures });
  if (next === snapshot) return;
  snapshot = next;
  window.dispatchEvent(new Event(CHANGED_EVENT));
}

/**
 * One reachability probe against the API's liveness endpoint.
 *
 * `cache: "no-store"` matters — a cached 200 would report a healthy API long
 * after it stopped answering. The endpoint does no database work and is exempt
 * from rate limiting, so this is cheap to repeat.
 */
async function probe(): Promise<boolean> {
  try {
    const res = await fetch(`${API}/api/health/live`, {
      cache: "no-store",
      signal: AbortSignal.timeout(PROBE_TIMEOUT_MS),
    });
    return res.ok;
  } catch {
    return false;
  }
}

async function runProbe() {
  // No point spending a request when the browser already knows the link is
  // down; the `online` event will restart the loop.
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
  // Stop probing once nothing is listening — a background tab left open
  // overnight should not keep a request loop alive.
  if (subscribers === 0) {
    timer = null;
    return;
  }
  timer = setTimeout(runProbe, nextProbeDelay(consecutiveFailures));
}

function onBrowserOnline() {
  browserOnline = true;
  // Probe immediately: the link is back, but that says nothing about whether
  // the API is reachable, and the user is staring at the offline screen.
  consecutiveFailures = 0;
  recompute();
  void runProbe();
}

function onBrowserOffline() {
  browserOnline = false;
  apiReachable = false;
  recompute();
  schedule();
}

function onVisibilityChange() {
  // A tab restored from the background may have missed the whole outage.
  if (document.visibilityState === "visible") void runProbe();
}

function start() {
  if (started) return;
  started = true;
  browserOnline = navigator.onLine;
  window.addEventListener("online", onBrowserOnline);
  window.addEventListener("offline", onBrowserOffline);
  document.addEventListener("visibilitychange", onVisibilityChange);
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
// The server cannot know, and rendering the offline screen into the HTML would
// flash it at every visitor before hydration.
const getServerSnapshot = (): ConnectivityState => "online";

/** Reactive connectivity state. */
export function useConnectivity(): ConnectivityState {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

/** Convenience: true when writes should be blocked. */
export function useIsOffline(): boolean {
  return useConnectivity() === "offline";
}

/**
 * Non-reactive read, for imperative code such as `apiFetch`.
 *
 * Returns "online" during server rendering so nothing on the server ever
 * decides it is offline.
 */
export function currentConnectivity(): ConnectivityState {
  if (typeof window === "undefined") return "online";
  return snapshot;
}

/**
 * Report a failed request so the gate reacts without waiting for the heartbeat.
 *
 * Called by `apiFetch` when a request dies at the network layer. Without it,
 * the first sign of an outage is whatever the user clicked failing silently,
 * and the offline screen arrives up to `HEARTBEAT_MS` later.
 */
export function reportNetworkFailure() {
  if (typeof window === "undefined") return;
  apiReachable = false;
  // Increments rather than clamping to 1: two independent requests dying at the
  // network layer is real evidence, and clamping meant repeated failures could
  // never reach OFFLINE_AFTER_FAILURES on their own.
  consecutiveFailures += 1;
  recompute();
  schedule();
}

/** Force an immediate probe — used by the "Try again" button. */
export async function recheckConnectivity(): Promise<ConnectivityState> {
  if (typeof window === "undefined") return "online";
  browserOnline = navigator.onLine;
  await runProbe();
  return snapshot;
}

export { HEARTBEAT_MS };
