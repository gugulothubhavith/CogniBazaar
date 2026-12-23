import type { EmailContent } from "./email-layout";

/**
 * Every transactional email the platform sends.
 *
 * Declared in code rather than seeded as editable rows because the *structure*
 * of a one-time-code email is not something an operator should be able to break
 * with a stray edit. Wording that genuinely varies (marketing, announcements)
 * still goes through `NotificationTemplate` in the database.
 *
 * Each builder receives already-resolved values — no template soup, no
 * `${}` substitution at send time, and every field is escaped by the layout.
 */

export type TemplateKey =
  | "otp"
  | "welcome"
  | "password_reset"
  | "password_changed"
  | "order_placed"
  | "order_shipped"
  | "order_delivered"
  | "refund_issued"
  | "invoice_ready"
  | "complaint_update"
  | "seller_approved"
  | "seller_payout"
  | "security_alert"
  | "staff_invite";

export type EmailTemplate = {
  key: TemplateKey;
  /** Shown in the admin's template list. */
  label: string;
  /** Transactional mail ignores marketing preferences; promotional does not. */
  category: "transactional" | "security" | "promotional";
  subject: (v: Record<string, string>) => string;
  build: (v: Record<string, string>) => EmailContent;
  /** Realistic values so the admin can preview without a live send. */
  sample: Record<string, string>;
};

const inr = (v: string) => `₹${Number(v || 0).toLocaleString("en-IN")}`;

export const EMAIL_TEMPLATES: Record<TemplateKey, EmailTemplate> = {
  otp: {
    key: "otp",
    label: "One-time code",
    category: "security",
    subject: (v) => `${v.code} is your ${v.brand} verification code`,
    build: (v) => ({
      preview: `Your code is ${v.code}. It expires in ${v.minutes} minutes.`,
      greeting: `Hi ${v.name},`,
      blocks: [
        { kind: "paragraph", text: "Use this code to continue signing in." },
        { kind: "code", value: v.code, caption: `Expires in ${v.minutes} minutes` },
        {
          kind: "notice",
          tone: "warning",
          text: "Nobody from our team will ever ask you for this code. If you didn't request it, someone may have your password — change it now.",
        },
      ],
    }),
    sample: { name: "Priya", code: "482913", minutes: "10", brand: "CogniBazaar" },
  },

  welcome: {
    key: "welcome",
    label: "Welcome",
    category: "transactional",
    subject: (v) => `Welcome to ${v.brand}`,
    build: (v) => ({
      preview: "Your account is ready.",
      greeting: `Hi ${v.name},`,
      blocks: [
        { kind: "heading", text: "Your account is ready" },
        { kind: "paragraph", text: "Every product carries its full price history, so you can see whether today is actually a good time to buy." },
        { kind: "button", label: "Start shopping", href: v.shopUrl },
      ],
    }),
    sample: { name: "Priya", brand: "CogniBazaar", shopUrl: "http://localhost:3000" },
  },

  password_reset: {
    key: "password_reset",
    label: "Password reset",
    category: "security",
    subject: () => "Reset your password",
    build: (v) => ({
      preview: `This link expires in ${v.minutes} minutes.`,
      greeting: `Hi ${v.name},`,
      blocks: [
        { kind: "paragraph", text: "Someone asked to reset the password on this account. If that was you, choose a new one:" },
        { kind: "button", label: "Set a new password", href: v.resetUrl },
        { kind: "paragraph", text: `The link expires in ${v.minutes} minutes and can only be used once.` },
        {
          kind: "notice",
          tone: "info",
          // Reassurance matters here: a reset email nobody asked for is
          // alarming, and the honest answer is that nothing has changed yet.
          text: "If you didn't request this, you can ignore this email — your password has not been changed.",
        },
      ],
    }),
    sample: { name: "Priya", minutes: "15", resetUrl: "http://localhost:3000/reset-password?token=sample" },
  },

  password_changed: {
    key: "password_changed",
    label: "Password changed",
    category: "security",
    subject: () => "Your password was changed",
    build: (v) => ({
      preview: "If this wasn't you, act now.",
      greeting: `Hi ${v.name},`,
      blocks: [
        { kind: "paragraph", text: "The password on your account was just changed, and every other signed-in device has been signed out." },
        { kind: "facts", rows: [{ label: "When", value: v.when }, { label: "From", value: v.ip || "Unknown location" }] },
        { kind: "notice", tone: "warning", text: "If this wasn't you, reset your password immediately and contact support." },
      ],
    }),
    sample: { name: "Priya", when: "17 Aug 2026, 10:30", ip: "203.0.113.10" },
  },

  order_placed: {
    key: "order_placed",
    label: "Order placed",
    category: "transactional",
    subject: (v) => `Order confirmed — ${v.orderRef}`,
    build: (v) => ({
      preview: `We've got your order ${v.orderRef}.`,
      greeting: `Hi ${v.name},`,
      blocks: [
        { kind: "heading", text: "Order confirmed" },
        { kind: "paragraph", text: "The seller has been notified and will begin preparing your parcel." },
        {
          kind: "facts",
          rows: [
            { label: "Order", value: v.orderRef },
            { label: "Items", value: v.itemCount },
            { label: "Total paid", value: inr(v.total) },
          ],
        },
        { kind: "button", label: "Track this order", href: v.orderUrl },
        // No delivery date: the platform has no owned logistics, so any date
        // here would be a promise it cannot keep.
        { kind: "paragraph", text: "You'll get an estimated delivery window from the courier once the parcel is collected." },
      ],
    }),
    sample: { name: "Priya", orderRef: "CGBZ8K2M4XIN", itemCount: "2", total: "12480", orderUrl: "http://localhost:3000/account/orders" },
  },

  order_shipped: {
    key: "order_shipped",
    label: "Order shipped",
    category: "transactional",
    subject: (v) => `Your order is on its way — ${v.orderRef}`,
    build: (v) => ({
      preview: `${v.courier} has your parcel.`,
      greeting: `Hi ${v.name},`,
      blocks: [
        { kind: "heading", text: "On its way" },
        {
          kind: "facts",
          rows: [
            { label: "Order", value: v.orderRef },
            { label: "Courier", value: v.courier },
            { label: "Tracking", value: v.trackingId },
          ],
        },
        { kind: "button", label: "Track your parcel", href: v.orderUrl },
        { kind: "paragraph", text: "Delivery estimates come from the courier and can shift — we'll email you again when it arrives." },
      ],
    }),
    sample: { name: "Priya", orderRef: "CGBZ8K2M4XIN", courier: "CogniShip Express", trackingId: "CBAWB0000184", orderUrl: "http://localhost:3000/account/orders" },
  },

  order_delivered: {
    key: "order_delivered",
    label: "Order delivered",
    category: "transactional",
    subject: (v) => `Delivered — ${v.orderRef}`,
    build: (v) => ({
      preview: "Your invoice is ready to download.",
      greeting: `Hi ${v.name},`,
      blocks: [
        { kind: "heading", text: "Delivered" },
        { kind: "paragraph", text: "Your order has been marked delivered, and your tax invoice is now available." },
        { kind: "button", label: "View order and invoice", href: v.orderUrl },
        { kind: "paragraph", text: `Something wrong? You can raise it with the seller within ${v.returnWindow} days.` },
      ],
    }),
    sample: { name: "Priya", orderRef: "CGBZ8K2M4XIN", returnWindow: "7", orderUrl: "http://localhost:3000/account/orders" },
  },

  refund_issued: {
    key: "refund_issued",
    label: "Refund issued",
    category: "transactional",
    subject: (v) => `Refund of ${inr(v.amount)} issued`,
    build: (v) => ({
      preview: `${inr(v.amount)} is on its way back to you.`,
      greeting: `Hi ${v.name},`,
      blocks: [
        { kind: "heading", text: "Refund issued" },
        {
          kind: "facts",
          rows: [
            { label: "Order", value: v.orderRef },
            { label: "Amount", value: inr(v.amount) },
            { label: "Back to", value: v.method },
          ],
        },
        // Bank timing is outside the platform's control and is the single most
        // common support question after a refund, so it is stated up front.
        { kind: "paragraph", text: "Banks typically take 5–7 working days to show this on your statement." },
      ],
    }),
    sample: { name: "Priya", orderRef: "CGBZ8K2M4XIN", amount: "12480", method: "Original payment method" },
  },

  invoice_ready: {
    key: "invoice_ready",
    label: "Invoice ready",
    category: "transactional",
    subject: (v) => `Tax invoice ${v.invoiceNumber}`,
    build: (v) => ({
      preview: `Invoice ${v.invoiceNumber} is ready.`,
      greeting: `Hi ${v.name},`,
      blocks: [
        { kind: "paragraph", text: "Your tax invoice is available to download." },
        { kind: "facts", rows: [{ label: "Invoice", value: v.invoiceNumber }, { label: "Order", value: v.orderRef }, { label: "Total", value: inr(v.total) }] },
        { kind: "button", label: "Download invoice", href: v.invoiceUrl },
      ],
    }),
    sample: { name: "Priya", invoiceNumber: "CB/INV/2026/000184", orderRef: "CGBZ8K2M4XIN", total: "12480", invoiceUrl: "http://localhost:3000/account/orders" },
  },

  complaint_update: {
    key: "complaint_update",
    label: "Complaint update",
    category: "transactional",
    subject: (v) => `Update on your complaint — ${v.subjectLine}`,
    build: (v) => ({
      preview: v.preview,
      greeting: `Hi ${v.name},`,
      blocks: [
        { kind: "heading", text: "There's an update" },
        { kind: "facts", rows: [{ label: "Complaint", value: v.subjectLine }, { label: "Status", value: v.status }, { label: "From", value: v.from }] },
        { kind: "paragraph", text: v.preview },
        { kind: "button", label: "Open the conversation", href: v.threadUrl },
      ],
    }),
    sample: { name: "Priya", subjectLine: "Package arrived damaged", status: "In progress", from: "Seller", preview: "We can send a replacement.", threadUrl: "http://localhost:3000/account/feedback" },
  },

  seller_approved: {
    key: "seller_approved",
    label: "Seller approved",
    category: "transactional",
    subject: () => "You're approved to sell",
    build: (v) => ({
      preview: "Your seller account is live.",
      greeting: `Hi ${v.name},`,
      blocks: [
        { kind: "heading", text: "You're approved" },
        { kind: "paragraph", text: `${v.storeName} is approved. You can list products and start trading.` },
        { kind: "button", label: "Open your seller dashboard", href: v.dashboardUrl },
        { kind: "paragraph", text: `Commission on your sales is ${v.commissionPct}%. Payouts settle to your registered account.` },
      ],
    }),
    sample: { name: "Aarohi", storeName: "Aarohi Electronics", commissionPct: "10", dashboardUrl: "http://localhost:3000/seller/dashboard" },
  },

  seller_payout: {
    key: "seller_payout",
    label: "Seller payout",
    category: "transactional",
    subject: (v) => `Payout of ${inr(v.amount)} released`,
    build: (v) => ({
      preview: `${inr(v.amount)} released to your account.`,
      greeting: `Hi ${v.name},`,
      blocks: [
        { kind: "heading", text: "Payout released" },
        {
          kind: "facts",
          rows: [
            { label: "Period", value: v.period },
            { label: "Gross sales", value: inr(v.gross) },
            { label: "Commission", value: `− ${inr(v.commission)}` },
            { label: "Released", value: inr(v.amount) },
          ],
        },
        { kind: "button", label: "See the breakdown", href: v.payoutsUrl },
      ],
    }),
    sample: { name: "Aarohi", period: "1–15 Aug 2026", gross: "148000", commission: "14800", amount: "133200", payoutsUrl: "http://localhost:3000/seller/payouts" },
  },

  security_alert: {
    key: "security_alert",
    label: "Security alert",
    category: "security",
    subject: (v) => `Security alert: ${v.event}`,
    build: (v) => ({
      preview: v.event,
      greeting: `Hi ${v.name},`,
      blocks: [
        { kind: "heading", text: "Unusual activity" },
        { kind: "paragraph", text: v.detail },
        { kind: "facts", rows: [{ label: "When", value: v.when }, { label: "IP", value: v.ip || "Unknown" }, { label: "Device", value: v.device || "Unknown" }] },
        { kind: "notice", tone: "warning", text: "If this wasn't you, change your password and review your signed-in devices." },
        { kind: "button", label: "Review account security", href: v.securityUrl },
      ],
    }),
    sample: { name: "Priya", event: "New sign-in", detail: "Someone signed in from a device we haven't seen before.", when: "17 Aug 2026, 10:30", ip: "203.0.113.10", device: "Chrome on Windows", securityUrl: "http://localhost:3000/account/security" },
  },

  staff_invite: {
    key: "staff_invite",
    label: "Staff invitation",
    category: "security",
    subject: (v) => `Your ${v.brand} staff account`,
    build: (v) => ({
      preview: "Sign in and set your own password.",
      greeting: `Hi ${v.name},`,
      blocks: [
        { kind: "heading", text: "Your staff account is ready" },
        { kind: "paragraph", text: `You've been set up as ${v.roleName}. Sign in with the temporary password you were given separately, then choose your own.` },
        { kind: "facts", rows: [{ label: "Employee ID", value: v.employeeId }, { label: "Role", value: v.roleName }] },
        { kind: "button", label: "Sign in", href: v.adminUrl },
        {
          kind: "notice",
          tone: "warning",
          // The temporary password is deliberately not in this email: sending
          // the account and its password down the same channel means one
          // compromised inbox is a complete compromise.
          text: "The control plane stays locked until you set a new password, and two-factor enrolment is required within a week.",
        },
      ],
    }),
    sample: { name: "Priya", brand: "CogniBazaar", roleName: "Support Agent", employeeId: "CB-0007", adminUrl: "http://localhost:4200" },
  },
};

export const TEMPLATE_KEYS = Object.keys(EMAIL_TEMPLATES) as TemplateKey[];

export function isTemplateKey(key: string): key is TemplateKey {
  return key in EMAIL_TEMPLATES;
}
