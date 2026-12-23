import { createHmac } from "node:crypto";
import { BadRequestException, Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { PaymentGateway } from "./gateway";

export type RazorpayOrder = {
  id: string; // order_xxx
  amount: number; // in paise
  currency: string;
  status: string;
};

/**
 * Thin, dependency-free Razorpay client.
 *
 * Uses the public REST API (https://api.razorpay.com/v1) with HTTP Basic auth
 * (key_id:key_secret) — no SDK needed. Razorpay Checkout (opened on the client)
 * natively supports cards, netbanking, UPI and wallets, so a single integration
 * covers every method the user asked for.
 *
 * Money: the rest of the app works in whole rupees (₹). Razorpay works in paise,
 * so we ×100 on the way out and never trust client-sent amounts — the amount is
 * always recomputed server-side before an order is created.
 *
 * Security: `verifySignature` implements Razorpay's documented HMAC-SHA256 check
 * (`order_id|payment_id` signed with the key secret). Webhooks are verified with
 * the separate webhook secret over the raw body.
 */
@Injectable()
export class RazorpayService implements PaymentGateway {
  readonly id = "razorpay" as const;
  private readonly logger = new Logger("Razorpay");
  private readonly keyId: string;
  private readonly keySecret: string;
  private readonly webhookSecret: string;
  private readonly base = "https://api.razorpay.com/v1";

  constructor(private readonly config: ConfigService) {
    this.keyId = this.config.get<string>("RAZORPAY_KEY_ID") ?? "";
    this.keySecret = this.config.get<string>("RAZORPAY_KEY_SECRET") ?? "";
    this.webhookSecret = this.config.get<string>("RAZORPAY_WEBHOOK_SECRET") ?? "";
  }

  /** True only when real keys are present (otherwise the app runs in mock mode). */
  get configured(): boolean {
    return !!this.keyId && !!this.keySecret;
  }

  /** The public key id — safe to expose to the browser for Checkout. */
  get publicKeyId(): string {
    return this.keyId;
  }

  private authHeader(): string {
    return `Basic ${Buffer.from(`${this.keyId}:${this.keySecret}`).toString("base64")}`;
  }

  /** Create a Razorpay order for `amountRupees` (₹). Receipt links it back to us. */
  async createOrder(amountRupees: number, receipt: string, notes: Record<string, string> = {}): Promise<RazorpayOrder> {
    if (!this.configured) {
      throw new BadRequestException("Razorpay is not configured (missing RAZORPAY_KEY_ID/SECRET).");
    }
    const amount = Math.round(amountRupees * 100); // ₹ → paise
    const res = await fetch(`${this.base}/orders`, {
      method: "POST",
      headers: { Authorization: this.authHeader(), "Content-Type": "application/json" },
      body: JSON.stringify({ amount, currency: "INR", receipt, notes, payment_capture: 1 }),
    });
    if (!res.ok) {
      const text = await res.text();
      this.logger.error(`createOrder failed (${res.status}): ${text}`);
      throw new BadRequestException("Could not start the payment. Please try again.");
    }
    return (await res.json()) as RazorpayOrder;
  }

  /**
   * Verify the checkout callback signature. Razorpay returns
   * { razorpay_order_id, razorpay_payment_id, razorpay_signature }; the signature
   * is HMAC_SHA256(order_id + "|" + payment_id, key_secret).
   */
  verifySignature(orderId: string, paymentId: string, signature: string): boolean {
    if (!this.keySecret) return false;
    const expected = createHmac("sha256", this.keySecret)
      .update(`${orderId}|${paymentId}`)
      .digest("hex");
    return this.timingSafeEqual(expected, signature);
  }

  /** Verify a webhook payload against X-Razorpay-Signature (HMAC over the raw body). */
  verifyWebhook(rawBody: string, signature: string): boolean {
    if (!this.webhookSecret) return false;
    const expected = createHmac("sha256", this.webhookSecret).update(rawBody).digest("hex");
    return this.timingSafeEqual(expected, signature);
  }

  /** Fetch a payment to learn the method (card/upi/netbanking) + verified amount. */
  async fetchPayment(paymentId: string): Promise<{ method?: string; amount?: number; status?: string } | null> {
    if (!this.configured) return null;
    try {
      const res = await fetch(`${this.base}/payments/${paymentId}`, {
        headers: { Authorization: this.authHeader() },
      });
      if (!res.ok) return null;
      const p = (await res.json()) as { method?: string; amount?: number; status?: string };
      return { method: p.method, amount: p.amount, status: p.status };
    } catch {
      return null;
    }
  }

  private timingSafeEqual(a: string, b: string): boolean {
    if (a.length !== b.length) return false;
    let mismatch = 0;
    for (let i = 0; i < a.length; i++) mismatch |= a.charCodeAt(i) ^ b.charCodeAt(i);
    return mismatch === 0;
  }
}
