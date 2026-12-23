/**
 * The payment gateway contract.
 *
 * Everything in the platform that moves money talks to this interface, never to
 * a concrete gateway. Two implementations exist:
 *
 *   `razorpay` — the live gateway (cards · netbanking · UPI · wallets).
 *   `sandbox`  — a simulated gateway for local development. It is not a stub:
 *                it mints real HMAC signatures with the same construction, so
 *                the order → sign → verify path is genuinely exercised without
 *                money or credentials.
 *
 * The active implementation is chosen from `PAYMENTS_PROVIDER` at boot, and the
 * sandbox is rejected in production by `env.validation.ts` — otherwise anyone
 * could mint a valid signature and take paid goods for free.
 */

/** DI token for the active gateway. */
export const PAYMENT_GATEWAY = "PAYMENT_GATEWAY";

export type GatewayId = "razorpay" | "sandbox";

export type GatewayOrder = {
  /** Gateway-side order id (`order_…`). Stored on the PaymentIntent. */
  id: string;
  /** Amount in the smallest currency unit (paise). */
  amount: number;
  currency: string;
  status: string;
};

export type GatewayPayment = {
  method?: string;
  amount?: number;
  status?: string;
};

export interface PaymentGateway {
  readonly id: GatewayId;

  /** False when credentials are missing; callers must refuse to take payment. */
  readonly configured: boolean;

  /**
   * The publishable key the browser needs to open the checkout window. Safe to
   * expose; the secret half never leaves the server.
   */
  readonly publicKeyId: string;

  /** Create a gateway order for `amountRupees` (₹). `receipt` links it back to us. */
  createOrder(
    amountRupees: number,
    receipt: string,
    notes?: Record<string, string>,
  ): Promise<GatewayOrder>;

  /** Verify the checkout callback: HMAC_SHA256(`orderId|paymentId`, secret). */
  verifySignature(orderId: string, paymentId: string, signature: string): boolean;

  /** Verify a webhook payload against its signature header (HMAC over the raw body). */
  verifyWebhook(rawBody: string, signature: string): boolean;

  /** Look up a settled payment to learn the instrument used and its true amount. */
  fetchPayment(paymentId: string): Promise<GatewayPayment | null>;
}
