/**
 * Connectivity decisions, as pure functions.
 *
 * CogniBazaar is an internet-only application: prices, stock, carts and orders
 * are all server-owned, and there is no offline mode to degrade into. Rather
 * than let a disconnected browser show stale prices and accept an order it can
 * never submit, the storefront blocks and says so.
 *
 * The policy lives apart from the React store so the interesting parts —
 * when we decide we are offline, and how hard we retry — can be tested without
 * a DOM, a timer or a network.
 */

export type ConnectivityState = "online" | "offline" | "checking";

/** First retry delay after losing the connection. */
export const PROBE_BASE_MS = 2_000;
/** Ceiling for the backoff — long enough to stop hammering, short enough that
 *  a returning connection is noticed within a few seconds. */
export const PROBE_MAX_MS = 30_000;
/** Heartbeat while everything is healthy. */
export const HEARTBEAT_MS = 25_000;
/** A probe that takes longer than this counts as unreachable. */
export const PROBE_TIMEOUT_MS = 5_000;

/**
 * How long to wait before the next reachability probe.
 *
 * Exponential with a cap. A fixed short interval would turn a five-minute
 * outage into 150 requests per tab, all of which fail; a fixed long one makes
 * recovery feel broken because the page sits on the offline screen for half a
 * minute after the connection is back.
 */
export function nextProbeDelay(consecutiveFailures: number): number {
  if (consecutiveFailures <= 0) return HEARTBEAT_MS;
  const delay = PROBE_BASE_MS * 2 ** (consecutiveFailures - 1);
  return Math.min(delay, PROBE_MAX_MS);
}

/**
 * Consecutive failed probes before we are willing to say "offline".
 *
 * One failure is not evidence of an outage. An API restart, a deploy, a laptop
 * waking from sleep, or a single dropped packet all produce exactly one failed
 * probe — and announcing an outage for each of those cries wolf until people
 * stop reading the message.
 */
export const OFFLINE_AFTER_FAILURES = 2;

/**
 * Resolve the signals into one state.
 *
 * `navigator.onLine` is necessary but nowhere near sufficient: it reports the
 * link, not the internet. A laptop on a café wifi that needs a captive-portal
 * login, or one behind a router whose uplink is down, reports `true` while
 * every request fails. So a negative from the browser is trusted immediately —
 * it is never wrong about being disconnected — and a positive is only believed
 * once a request to our own API has actually come back.
 *
 * A failed probe, though, is held at "checking" until it has happened
 * `OFFLINE_AFTER_FAILURES` times. "checking" renders nothing, so a brief blip
 * passes unnoticed instead of interrupting someone mid-page.
 */
export function resolveState(input: {
  browserOnline: boolean;
  apiReachable: boolean | null;
  consecutiveFailures?: number;
}): ConnectivityState {
  if (!input.browserOnline) return "offline";
  if (input.apiReachable === null) return "checking";
  if (input.apiReachable) return "online";
  const failures = input.consecutiveFailures ?? OFFLINE_AFTER_FAILURES;
  return failures >= OFFLINE_AFTER_FAILURES ? "offline" : "checking";
}

/**
 * Does this request change server state?
 *
 * Reads are allowed to fail on their own terms — a product grid that cannot
 * load shows its own empty state. Writes are blocked before they are attempted,
 * because a failed write is ambiguous in a way a failed read is not: the caller
 * cannot tell a request that never left from one that was applied and lost its
 * response, and retrying the second one double-charges someone.
 */
export function isMutation(method: string | undefined): boolean {
  const verb = (method ?? "GET").toUpperCase();
  return verb !== "GET" && verb !== "HEAD" && verb !== "OPTIONS";
}

/**
 * Is this failure a lost connection, or did the server answer with an error?
 *
 * Only the former should trip the offline gate. A 500 from a reachable API is a
 * bug to surface, not a reason to tell someone to check their wifi — and
 * showing the offline screen for it hides the real problem.
 */
export function isNetworkFailure(error: unknown): boolean {
  if (error instanceof DOMException) {
    // AbortError from our own request timeout, TimeoutError from AbortSignal.timeout.
    return error.name === "AbortError" || error.name === "TimeoutError";
  }
  // fetch() rejects with a TypeError when the request never reached a server:
  // DNS failure, refused connection, dropped link, CORS preflight failure.
  return error instanceof TypeError;
}
