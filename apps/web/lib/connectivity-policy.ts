/**
 * Connectivity policy — re-exported from the shared package.
 *
 * The implementation lives in `@cognibazaar/ui` (`src/connectivity-policy.ts`)
 * because the admin control plane gates on exactly the same rules. Keeping two
 * copies would let them drift, and the failure mode is subtle: one app trusting
 * `navigator.onLine` while the other probes would leave an operator looking at a
 * working admin and a storefront insisting it is offline.
 *
 * This module stays so existing `@/lib/connectivity-policy` imports keep working.
 */
export {
  type ConnectivityState,
  HEARTBEAT_MS,
  OFFLINE_AFTER_FAILURES,
  PROBE_BASE_MS,
  PROBE_MAX_MS,
  PROBE_TIMEOUT_MS,
  isMutation,
  isNetworkFailure,
  nextProbeDelay,
  resolveState,
} from "@cognibazaar/ui";
