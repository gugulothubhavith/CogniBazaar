/**
 * Whether a given message may be sent to a given person, right now.
 *
 * Pure so the suppression rules can be tested exhaustively: the failure modes
 * here are "we spammed someone who opted out" and — far worse — "we suppressed
 * the one-time code that lets them into their account", and neither is visible
 * from a type check.
 */

export type Channel = "email" | "sms" | "whatsapp" | "push" | "in_app";

/** What kind of message this is, which decides how much the preferences bind. */
export type MessageClass =
  /** Credentials, sign-in codes, security alerts. Never suppressed. */
  | "security"
  /** Order updates, refunds, invoices. Sent, but respects channel choice. */
  | "transactional"
  /** Deals, recommendations, back-in-stock. Fully optional. */
  | "marketing";

export type Topic = "orders" | "price" | "back" | "deals" | "recos" | "account";

export type Preferences = {
  emailEnabled: boolean;
  smsEnabled: boolean;
  pushEnabled: boolean;
  whatsappEnabled: boolean;
  inAppEnabled: boolean;
  ordersTopic: boolean;
  priceAlerts: boolean;
  backInStock: boolean;
  dealsTopic: boolean;
  recommendations: boolean;
  quietHoursEnabled: boolean;
  quietStartMinute: number;
  quietEndMinute: number;
  timezone: string;
};

export const DEFAULT_PREFERENCES: Preferences = {
  emailEnabled: true,
  smsEnabled: false,
  pushEnabled: true,
  whatsappEnabled: false,
  inAppEnabled: true,
  ordersTopic: true,
  priceAlerts: true,
  backInStock: false,
  dealsTopic: true,
  recommendations: false,
  quietHoursEnabled: false,
  quietStartMinute: 22 * 60,
  quietEndMinute: 7 * 60,
  timezone: "Asia/Kolkata",
};

export type SendDecision =
  | { allowed: true }
  | { allowed: false; reason: string }
  /** Allowed, but should wait until quiet hours end. */
  | { allowed: false; reason: string; deferUntilMinute: number };

const CHANNEL_FLAG: Record<Channel, keyof Preferences> = {
  email: "emailEnabled",
  sms: "smsEnabled",
  whatsapp: "whatsappEnabled",
  push: "pushEnabled",
  in_app: "inAppEnabled",
};

const TOPIC_FLAG: Record<Topic, keyof Preferences | null> = {
  orders: "ordersTopic",
  price: "priceAlerts",
  back: "backInStock",
  deals: "dealsTopic",
  recos: "recommendations",
  // Account messages have no opt-out — they are how somebody learns their
  // password changed.
  account: null,
};

/** Local minutes-from-midnight in the user's timezone, falling back to UTC. */
export function localMinutes(at: Date, timezone: string): number {
  try {
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone: timezone,
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).formatToParts(at);
    const hour = Number(parts.find((p) => p.type === "hour")?.value ?? "0");
    const minute = Number(parts.find((p) => p.type === "minute")?.value ?? "0");
    return hour * 60 + minute;
  } catch {
    // An invalid timezone string must not stop a message going out.
    return at.getUTCHours() * 60 + at.getUTCMinutes();
  }
}

/**
 * Is `minute` inside the quiet window?
 *
 * The window normally wraps midnight (22:00 → 07:00), so a naive `start <= m &&
 * m < end` comparison would be false for the entire night and quiet hours would
 * silently never apply.
 */
export function inQuietHours(minute: number, start: number, end: number): boolean {
  if (start === end) return false;
  return start < end ? minute >= start && minute < end : minute >= start || minute < end;
}

export function decideSend(input: {
  channel: Channel;
  messageClass: MessageClass;
  topic?: Topic;
  preferences?: Partial<Preferences> | null;
  now?: Date;
}): SendDecision {
  const prefs: Preferences = { ...DEFAULT_PREFERENCES, ...(input.preferences ?? {}) };
  const { channel, messageClass, topic } = input;

  // Security mail bypasses every preference. Somebody who opted out of email
  // still needs the code that gets them back into their account, and honouring
  // an opt-out here would be a lockout, not a courtesy.
  if (messageClass === "security") return { allowed: true };

  if (!prefs[CHANNEL_FLAG[channel]]) {
    return { allowed: false, reason: `${channel} is switched off in preferences` };
  }

  if (topic) {
    const flag = TOPIC_FLAG[topic];
    if (flag && !prefs[flag]) {
      return { allowed: false, reason: `the "${topic}" topic is switched off` };
    }
  }

  // Marketing is the only class quiet hours hold back. An order-shipped notice
  // at 23:00 is wanted; a discount push at 23:00 is not.
  if (messageClass === "marketing" && prefs.quietHoursEnabled) {
    const minute = localMinutes(input.now ?? new Date(), prefs.timezone);
    if (inQuietHours(minute, prefs.quietStartMinute, prefs.quietEndMinute)) {
      return {
        allowed: false,
        reason: "within the user's quiet hours",
        deferUntilMinute: prefs.quietEndMinute,
      };
    }
  }

  return { allowed: true };
}

/** `1320` → `"22:00"`, for display. */
export function formatMinute(minute: number): string {
  const m = ((minute % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
}
