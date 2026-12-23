import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { BadRequestException, Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { GatewayOrder, GatewayPayment, PaymentGateway } from "./gateway";

/** What the shopper chose to pay with in the sandbox window. */
export type SandboxInstrument = "card" | "upi" | "netbanking" | "wallet";

/** How the simulated payment should end. */
export type SandboxOutcome = "success" | "failure" | "timeout";

const INSTRUMENTS: readonly SandboxInstrument[] = ["card", "upi", "netbanking", "wallet"];

/**
 * A simulated payment gateway for local development.
 *
 * This is deliberately **not** a mock that returns `{ paid: true }`. It mints
 * real HMAC-SHA256 signatures using the same `orderId|paymentId` construction
 * Razorpay uses, so `PaymentsService.verifyOrder` runs its genuine verification
 * against them. A signature the sandbox did not sign is rejected exactly as a
 * forged Razorpay signature would be — which means the code path you exercise
 * in development is the code path that runs in production.
 *
 * The signing secret is derived from `JWT_ACCESS_SECRET` rather than hardcoded,
 * so no key material lives in source and two installations cannot sign for each
 * other. When that secret is absent the key is random per process: in-flight
 * sandbox payments do not survive a restart, which is the safe failure.
 *
 * `env.validation.ts` refuses to boot with `PAYMENTS_PROVIDER=sandbox` in
 * production. Without that gate anyone could take paid goods for free.
 */
@Injectable()
export class SandboxGatewayService implements PaymentGateway {
  readonly id = "sandbox" as const;
  private readonly log = new Logger("SandboxGateway");
  private readonly secret: string;

  constructor(config: ConfigService) {
    const root = (config.get<string>("JWT_ACCESS_SECRET") ?? "").trim();
    this.secret = root
      ? createHmac("sha256", root).update("payments:sandbox:v1").digest("hex")
      : randomBytes(32).toString("hex");
    if (!root) {
      this.log.warn(
        "JWT_ACCESS_SECRET is unset — sandbox payments are signed with a per-process key and will not survive a restart.",
      );
    }
  }

  /** The sandbox needs no credentials, so it is always ready. */
  get configured(): boolean {
    return true;
  }

  /**
   * There is no publishable key to hand out — the browser opens our own in-app
   * window rather than a hosted one. Returned so the shape matches the live
   * gateway and the storefront needs no special case.
   */
  get publicKeyId(): string {
    return "sandbox";
  }

  async createOrder(
    amountRupees: number,
    receipt: string,
    _notes: Record<string, string> = {},
  ): Promise<GatewayOrder> {
    const id = `order_sbx_${randomBytes(10).toString("hex")}`;
    this.log.log(`created ${id} for ₹${amountRupees} (${receipt})`);
    return {
      id,
      amount: Math.round(amountRupees * 100), // ₹ → paise, as the live gateway reports
      currency: "INR",
      status: "created",
    };
  }

  /**
   * Simulate the shopper completing the payment window.
   *
   * Returns the same triple Razorpay's checkout handler delivers, so the caller
   * posts it to the unchanged `/payments/orders/verify` endpoint.
   */
  settle(
    orderId: string,
    instrument: SandboxInstrument,
    outcome: SandboxOutcome,
  ): { paymentId: string; signature: string } {
    if (outcome === "failure") {
      throw new BadRequestException(
        "Your bank declined this payment. No money was taken — please try another method.",
      );
    }
    if (outcome === "timeout") {
      throw new BadRequestException(
        "The payment timed out before your bank confirmed it. If money left your account it will be returned within 5 working days.",
      );
    }

    const chosen = INSTRUMENTS.includes(instrument) ? instrument : "card";
    // The instrument is carried in the id so fetchPayment can report it later
    // without the sandbox having to keep state.
    const paymentId = `pay_sbx_${chosen}_${randomBytes(8).toString("hex")}`;
    return { paymentId, signature: this.sign(orderId, paymentId) };
  }

  verifySignature(orderId: string, paymentId: string, signature: string): boolean {
    return this.equal(this.sign(orderId, paymentId), signature);
  }

  /**
   * The sandbox has no external caller, so nothing can legitimately present a
   * webhook signature for it. Refusing every payload keeps the webhook endpoint
   * closed rather than accepting unsigned order completions.
   */
  verifyWebhook(): boolean {
    return false;
  }

  async fetchPayment(paymentId: string): Promise<GatewayPayment | null> {
    if (!paymentId.startsWith("pay_sbx_")) return null;
    const method = paymentId.split("_")[2];
    return {
      method: INSTRUMENTS.includes(method as SandboxInstrument) ? method : "card",
      status: "captured",
    };
  }

  private sign(orderId: string, paymentId: string): string {
    return createHmac("sha256", this.secret).update(`${orderId}|${paymentId}`).digest("hex");
  }

  private equal(a: string, b: string): boolean {
    if (a.length !== b.length) return false;
    try {
      return timingSafeEqual(Buffer.from(a), Buffer.from(b));
    } catch {
      return false;
    }
  }
}
