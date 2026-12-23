import { Logger, Module } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { PAYMENT_GATEWAY, type PaymentGateway } from "./gateway";
import { RazorpayService } from "./razorpay.service";
import { SandboxGatewayService } from "./sandbox.service";

/**
 * Standalone payment-gateway module.
 *
 * Kept dependency-free so both SubscriptionsModule (plan checkouts) and
 * PaymentsModule (order checkouts) can import it without creating a circular
 * module dependency.
 *
 * `PAYMENT_GATEWAY` resolves to whichever implementation `PAYMENTS_PROVIDER`
 * selects. Both concrete services are also exported, because the webhook route
 * is Razorpay-specific and the sandbox settle route is sandbox-specific.
 */
@Module({
  providers: [
    RazorpayService,
    SandboxGatewayService,
    {
      provide: PAYMENT_GATEWAY,
      inject: [ConfigService, RazorpayService, SandboxGatewayService],
      useFactory: (
        config: ConfigService,
        razorpay: RazorpayService,
        sandbox: SandboxGatewayService,
      ): PaymentGateway => {
        const log = new Logger("PaymentGateway");
        const choice = (config.get<string>("PAYMENTS_PROVIDER") ?? "").trim().toLowerCase();

        if (choice === "razorpay") {
          if (!razorpay.configured) {
            // Not fatal here — env.validation already blocks this in production.
            // In development it means checkout will refuse rather than silently
            // fall through to a gateway that hands out goods for free.
            log.error("PAYMENTS_PROVIDER=razorpay but RAZORPAY_KEY_ID/SECRET are missing.");
          }
          return razorpay;
        }
        if (choice === "sandbox") {
          log.warn("Using the SANDBOX gateway — payments are simulated and no money moves.");
          return sandbox;
        }

        // Unset. Prefer the live gateway when it has credentials so a configured
        // deployment never quietly downgrades; otherwise fall back to the
        // sandbox so a fresh clone has a working checkout. Production cannot
        // reach this branch: env.validation requires the value explicitly.
        const resolved = razorpay.configured ? razorpay : sandbox;
        log.warn(`PAYMENTS_PROVIDER is unset — defaulting to "${resolved.id}".`);
        return resolved;
      },
    },
  ],
  exports: [PAYMENT_GATEWAY, RazorpayService, SandboxGatewayService],
})
export class GatewayModule {}
