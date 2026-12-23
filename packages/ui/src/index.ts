/**
 * @cognibazaar/ui — shared design-system primitives.
 *
 * Lightweight, dependency-minimal components shared across the storefront and
 * admin. Apps provide React + Tailwind (with the @cognibazaar/config preset).
 */
export { cn } from "./cn";
export { GradientText } from "./GradientText";
export { GlassCard } from "./GlassCard";
export { formatINR, formatCompact, formatCompactINR, discountPct, formatDate } from "./format";
// Shared by the storefront and the admin control plane. Both need to decide when
// they are offline, and two copies of that judgement would drift — one app would
// end up trusting navigator.onLine while the other did not.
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
} from "./connectivity-policy";
// Shared by the storefront (which reads the parameter) and the admin (which
// writes it). One parser, so the two cannot disagree about what is well-formed.
export {
  MAX_HIGHLIGHTS,
  buildHighlightParam,
  isPreviewRequest,
  parseHighlightIds,
} from "./preview-highlight";
// The API broadcasts these; the admin turns them into cache invalidations.
export {
  ENTITY_CHANGED_EVENT,
  type EntityAction,
  type EntityChange,
} from "./entity-events";
