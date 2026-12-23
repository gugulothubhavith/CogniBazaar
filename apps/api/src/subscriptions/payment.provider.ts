import { Logger } from "@nestjs/common";
import type { ConfigService } from "@nestjs/config";

/** DI token for the active payment provider. */
export const PAYMENT_PROVIDER = "PAYMENT_PROVIDER";

export type PaymentRequest = {
  sellerId: string;
  planKey: string;
  tier: string;
  /** Amount to charge in ₹ (already net of any coupon discount). */
  amount: number;
  couponCode?: string | null;
};

export type PaymentResult = {
  status: "paid" | "created" | "failed";
  provider: string;
  providerRef?: string | null;
};

/**
 * A payment gateway. The platform talks to this interface only, so swapping the
 * mock for a real gateway (Razorpay, Stripe…) never touches the business logic.
 */
export interface PaymentProvider {
  readonly name: string;
  charge(req: PaymentRequest): Promise<PaymentResult>;
}

/**
 * Mock provider — settles instantly. Used until real gateway keys are wired.
 * Records a deterministic-ish reference so the payment row is traceable.
 */
export class MockPaymentProvider implements PaymentProvider {
  readonly name = "mock";
  async charge(req: PaymentRequest): Promise<PaymentResult> {
    const ref = `mock_${req.planKey}_${Date.now().toString(36)}`;
    return { status: "paid", provider: this.name, providerRef: ref };
  }
}

/**
 * Razorpay provider — gateway-ready STUB. When PAYMENTS_PROVIDER=razorpay and
 * RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET are set, this is where order creation +
 * signature verification go. Today it logs and falls back to "created" so the
 * flow is observable without real money movement.
 */
export class RazorpayPaymentProvider implements PaymentProvider {
  readonly name = "razorpay";
  private readonly logger = new Logger("RazorpayPayment");
  constructor(
    private readonly keyId: string,
    private readonly keySecret: string,
  ) {}

  async charge(req: PaymentRequest): Promise<PaymentResult> {
    // TODO: create a Razorpay order via REST and return providerRef for the
    // client checkout; mark "paid" only after webhook signature verification.
    this.logger.warn(
      `Razorpay charge requested for ${req.planKey} (₹${req.amount}) — gateway integration is a stub.`,
    );
    return { status: "created", provider: this.name, providerRef: null };
  }
}

/** Picks the provider from config (defaults to the mock). */
export function createPaymentProvider(config: ConfigService): PaymentProvider {
  const choice = (config.get<string>("PAYMENTS_PROVIDER") ?? "mock").toLowerCase();
  const keyId = config.get<string>("RAZORPAY_KEY_ID");
  const keySecret = config.get<string>("RAZORPAY_KEY_SECRET");
  if (choice === "razorpay" && keyId && keySecret) {
    return new RazorpayPaymentProvider(keyId, keySecret);
  }
  return new MockPaymentProvider();
}
