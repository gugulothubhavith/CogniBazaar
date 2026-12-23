/**
 * Complaint SLA and lifecycle rules.
 *
 * Pure so the rules an operator will be measured against can be tested without
 * a database — an off-by-one in a due date is invisible until somebody is
 * wrongly reported as having missed a target.
 */

/** Hours to first response, by priority. */
export const SLA_HOURS: Record<string, number> = {
  urgent: 2,
  high: 8,
  medium: 24,
  low: 72,
};

const DEFAULT_SLA_HOURS = 24;

export function slaHoursFor(priority: string): number {
  return SLA_HOURS[priority] ?? DEFAULT_SLA_HOURS;
}

export function slaDueAt(priority: string, from: Date): Date {
  return new Date(from.getTime() + slaHoursFor(priority) * 3_600_000);
}

export type SlaState = {
  /** Null when the complaint has no due date (closed legacy rows). */
  dueAt: Date | null;
  /** Whether the first response landed in time. */
  status: "met" | "breached" | "at_risk" | "pending" | "unknown";
  /** Hours remaining, negative once overdue. Null when unknown. */
  hoursRemaining: number | null;
};

/**
 * Where a complaint stands against its SLA.
 *
 * Once a first response exists the verdict is settled — it does not flip back
 * to "breached" later just because the complaint is still open. Responding is
 * the commitment; resolving is tracked separately.
 */
export function slaState(
  complaint: { slaDueAt: Date | null; firstResponseAt: Date | null; priority: string },
  now = new Date(),
): SlaState {
  const { slaDueAt: dueAt, firstResponseAt, priority } = complaint;
  if (!dueAt) return { dueAt: null, status: "unknown", hoursRemaining: null };

  // Settled once answered: the commitment is to respond, and a verdict that
  // could flip back to "breached" days later would make the metric useless.
  if (firstResponseAt) {
    return {
      dueAt,
      status: firstResponseAt.getTime() <= dueAt.getTime() ? "met" : "breached",
      hoursRemaining: null,
    };
  }

  const hoursRemaining = Math.round(((dueAt.getTime() - now.getTime()) / 3_600_000) * 10) / 10;
  if (hoursRemaining < 0) return { dueAt, status: "breached", hoursRemaining };

  // "At risk" once under a quarter of this priority's own window is left, so an
  // urgent complaint flags after 30 minutes and a low one after two days —
  // a single absolute threshold would be wrong for one of them.
  const atRisk = hoursRemaining <= slaHoursFor(priority) * 0.25;
  return { dueAt, status: atRisk ? "at_risk" : "pending", hoursRemaining };
}

/** Complaint statuses, in lifecycle order. */
export const COMPLAINT_STATUSES = ["open", "in_progress", "resolved", "closed"] as const;
export type ComplaintStatus = (typeof COMPLAINT_STATUSES)[number];

/**
 * Which status changes are allowed.
 *
 * Reopening is deliberately possible from `resolved` and `closed`: a customer
 * whose problem came back must not have to raise a fresh complaint and lose the
 * history. Everything else moves forward only.
 */
const TRANSITIONS: Record<ComplaintStatus, ComplaintStatus[]> = {
  open: ["in_progress", "resolved", "closed"],
  in_progress: ["resolved", "closed", "open"],
  resolved: ["closed", "open"], // → open is a reopen
  closed: ["open"], // → open is a reopen
};

export function canTransition(from: string, to: string): boolean {
  const allowed = TRANSITIONS[from as ComplaintStatus];
  if (!allowed) return false;
  return from === to || allowed.includes(to as ComplaintStatus);
}

export function isReopen(from: string, to: string): boolean {
  return (from === "resolved" || from === "closed") && to === "open";
}

/** Who may act on a complaint, given the viewer and the complaint's routing. */
export type Party = "customer" | "seller" | "admin";

export function partyFor(
  viewer: { userId: string; role: string; sellerId?: string | null },
  complaint: { userId: string; sellerId: string | null },
): Party | null {
  if (viewer.role === "admin") return "admin";
  if (viewer.userId === complaint.userId) return "customer";
  if (viewer.sellerId && viewer.sellerId === complaint.sellerId) return "seller";
  return null;
}

/**
 * Whether a message should be visible to a given party.
 *
 * Internal notes are staff-only. Getting this wrong would show a customer the
 * private discussion about their own complaint, so it is a single explicit
 * function rather than a filter written at each call site.
 */
export function canSeeMessage(party: Party, message: { isInternal: boolean }): boolean {
  if (!message.isInternal) return true;
  return party === "admin";
}
