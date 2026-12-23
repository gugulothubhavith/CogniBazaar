"use client";

import { apiFetch } from "@/lib/api";

/**
 * Gateway-neutral payment client.
 *
 * The server decides which gateway is active (`PAYMENTS_PROVIDER`); the browser
 * only asks. Two shapes of payment window exist:
 *
 *   razorpay — their hosted popup, loaded from the Razorpay CDN on demand.
 *   sandbox  — our own in-app window (`components/checkout/sandbox-window.tsx`),
 *              which asks the server to settle. The signature it returns is a
 *              genuine HMAC minted server-side, so the verify step that follows
 *              is real verification, not a bypass.
 *
 * Both funnel into the same `/payments/orders/verify` call, so the checkout page
 * has one success path regardless of which gateway ran.
 */

const RAZORPAY_SCRIPT = "https://checkout.razorpay.com/v1/checkout.js";

export type GatewayId = "razorpay" | "sandbox";

export type PaymentConfig = {
  provider: GatewayId;
  configured: boolean;
  keyId: string;
};

export type PriceBreakdown = {
  subtotal: number;
  platformFeeAmt: number;
  /** Courier charge, waived above the free-delivery threshold. */
  deliveryFeeAmt: number;
  discount: number;
  total: number;
};

/** A checkout that still needs paying. */
export type PendingPayment = {
  alreadyPaid: false;
  provider: GatewayId;
  intentId: string;
  keyId: string;
  gatewayOrderId: string;
  amount: number;
  amountPaise: number;
  currency: string;
  breakdown: PriceBreakdown;
};

/** Replaying an idempotency key whose payment already went through. */
export type SettledCheckout = {
  alreadyPaid: true;
  orderId: string;
  breakdown: PriceBreakdown;
};

export type InitResult = PendingPayment | SettledCheckout;

/** What a completed payment window hands back, whichever gateway ran it. */
export type PaymentReceipt = {
  gatewayOrderId: string;
  paymentId: string;
  signature: string;
};

export type SandboxInstrument = "card" | "upi" | "netbanking" | "wallet";
export type SandboxOutcome = "success" | "failure" | "timeout";

/** Raised when the shopper closes the payment window without paying. */
export class PaymentCancelled extends Error {
  constructor() {
    super("Payment cancelled");
    this.name = "PaymentCancelled";
  }
}

// ── Server calls ──

export function getPaymentConfig() {
  return apiFetch<PaymentConfig>("/api/payments/config", { auth: false });
}

/** Price a basket server-side. Never trust a total computed in the browser. */
export function quoteCart(items: { productId: string; qty: number }[], couponCode?: string) {
  return apiFetch<PriceBreakdown & { currency: string }>("/api/payments/quote", {
    method: "POST",
    auth: false,
    body: { items, ...(couponCode ? { couponCode } : {}) },
  });
}

export function initOrderPayment(body: {
  items: { productId: string; qty: number }[];
  couponCode?: string;
  addressId?: string;
  idempotencyKey: string;
}) {
  return apiFetch<InitResult>("/api/payments/orders/init", { method: "POST", body });
}

export function verifyOrderPayment(receipt: PaymentReceipt) {
  return apiFetch<{ ok: boolean; order: { id: string } | null }>("/api/payments/orders/verify", {
    method: "POST",
    body: receipt,
  });
}

/** Sandbox only — ask the server to settle, and to sign the result. */
export function settleSandboxPayment(
  gatewayOrderId: string,
  instrument: SandboxInstrument,
  outcome: SandboxOutcome,
) {
  return apiFetch<PaymentReceipt>("/api/payments/sandbox/settle", {
    method: "POST",
    body: { gatewayOrderId, instrument, outcome },
  });
}

/**
 * One key per checkout attempt. Sent with init so a double-clicked button or a
 * retry after a dropped response reuses the same gateway order rather than
 * creating a second one — which is how a shopper ends up charged twice.
 */
export function newIdempotencyKey(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `ck_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;
}

// ── Razorpay hosted popup ──

type RazorpayHandlerResponse = {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
};

type RazorpayOptions = {
  key: string;
  amount: number; // paise
  currency: string;
  order_id: string;
  name: string;
  description?: string;
  prefill?: { name?: string; email?: string; contact?: string };
  theme?: { color?: string };
  handler: (res: RazorpayHandlerResponse) => void;
  modal?: { ondismiss?: () => void };
};

declare global {
  interface Window {
    Razorpay?: new (options: RazorpayOptions) => { open: () => void };
  }
}

let scriptPromise: Promise<boolean> | null = null;

/** Lazily inject the Razorpay Checkout script (once). */
export function loadRazorpay(): Promise<boolean> {
  if (typeof window === "undefined") return Promise.resolve(false);
  if (window.Razorpay) return Promise.resolve(true);
  if (scriptPromise) return scriptPromise;
  scriptPromise = new Promise<boolean>((resolve) => {
    const s = document.createElement("script");
    s.src = RAZORPAY_SCRIPT;
    // Razorpay's checkout bootstrap rotates, so a fixed SRI hash isn't viable;
    // crossOrigin enables CORS handling + clearer load-error visibility.
    s.crossOrigin = "anonymous";
    s.referrerPolicy = "strict-origin";
    s.onload = () => resolve(true);
    s.onerror = () => resolve(false);
    document.body.appendChild(s);
  });
  return scriptPromise;
}

/**
 * Open Razorpay's hosted popup for an already-created gateway order and resolve
 * with the receipt to verify. Rejects with `PaymentCancelled` if the shopper
 * closes it, so callers can stay quiet instead of showing a failure.
 */
export async function openRazorpayWindow(
  init: PendingPayment,
  meta: { name: string; description: string; prefill?: RazorpayOptions["prefill"] },
): Promise<PaymentReceipt> {
  const ok = await loadRazorpay();
  if (!ok || !window.Razorpay) {
    throw new Error("Could not load the payment window. Check your connection and try again.");
  }
  return new Promise<PaymentReceipt>((resolve, reject) => {
    const rzp = new (window.Razorpay as NonNullable<typeof window.Razorpay>)({
      key: init.keyId,
      amount: init.amountPaise,
      currency: init.currency,
      order_id: init.gatewayOrderId,
      name: meta.name,
      description: meta.description,
      prefill: meta.prefill,
      theme: { color: "#7c3aed" },
      handler: (res) =>
        resolve({
          gatewayOrderId: res.razorpay_order_id,
          paymentId: res.razorpay_payment_id,
          signature: res.razorpay_signature,
        }),
      modal: { ondismiss: () => reject(new PaymentCancelled()) },
    });
    rzp.open();
  });
}
