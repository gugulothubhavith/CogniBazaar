import { Logger } from "@nestjs/common";

// Substrings that mark a value as a shipped placeholder/default rather than a
// real secret. Any secret containing one of these is rejected in production.
const PLACEHOLDERS = [
  "change_me",
  "changeme",
  "change-me",
  "replace-me",
  "replace_me",
  "replace_with",
  "dev_access_secret",
  "dev_refresh_secret",
  "cognibazaar-dev-signing-key",
  "your-secret",
  "secret-here",
];

function looksLikePlaceholder(value: string): boolean {
  const v = value.toLowerCase();
  return PLACEHOLDERS.some((p) => v.includes(p));
}

/**
 * Fail-closed environment validation, wired into `ConfigModule.forRoot({ validate })`.
 *
 * In **production** every security-critical secret MUST be present, non-default,
 * and long enough, a real payment provider must be configured, and CORS must be
 * an explicit allow-list — otherwise the process refuses to boot. In non-production
 * we only warn so local dev stays frictionless.
 */
export function validateEnv(config: Record<string, unknown>): Record<string, unknown> {
  const logger = new Logger("EnvValidation");
  const isProd = (config.NODE_ENV ?? process.env.NODE_ENV) === "production";
  const errors: string[] = [];
  const warnings: string[] = [];
  const flag = (msg: string) => (isProd ? errors : warnings).push(msg);

  const requireSecret = (key: string, minLen = 32) => {
    const val = typeof config[key] === "string" ? (config[key] as string) : "";
    if (!val) return flag(`${key} is not set`);
    if (looksLikePlaceholder(val)) flag(`${key} is a known placeholder/default — set a real secret`);
    if (val.length < minLen) flag(`${key} must be at least ${minLen} characters (got ${val.length})`);
  };

  requireSecret("JWT_ACCESS_SECRET");
  requireSecret("JWT_REFRESH_SECRET");
  requireSecret("DOC_SIGNING_SECRET", 16);

  if (isProd) {
    if (!config.DATABASE_URL) errors.push("DATABASE_URL is not set");

    // /metrics sits outside the /api prefix and outside every Nest guard, so it
    // has no other protection. Without a token the scrape endpoint would expose
    // order counts, threat level and blocked IPs to the internet.
    requireSecret("METRICS_TOKEN", 16);

    const cors = typeof config.CORS_ORIGIN === "string" ? config.CORS_ORIGIN : "";
    if (!cors) errors.push("CORS_ORIGIN must be set explicitly in production");
    else if (cors.split(",").some((o) => o.trim() === "*"))
      errors.push("CORS_ORIGIN must not be '*' while credentials are enabled");

    // The sandbox gateway signs its own payments, so with it active anyone can
    // mint a valid signature and take paid goods for free. It must never be the
    // provider with real traffic.
    const provider = (typeof config.PAYMENTS_PROVIDER === "string" ? config.PAYMENTS_PROVIDER : "").toLowerCase();
    if (provider !== "razorpay")
      errors.push("PAYMENTS_PROVIDER must be 'razorpay' in production (the sandbox gateway grants paid goods for free)");
    else if (!config.RAZORPAY_KEY_ID || !config.RAZORPAY_KEY_SECRET)
      errors.push("RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET are required when PAYMENTS_PROVIDER=razorpay");

    if (!config.RAZORPAY_WEBHOOK_SECRET)
      warnings.push("RAZORPAY_WEBHOOK_SECRET is not set — webhook-based order fulfillment will be disabled");
  }

  for (const w of warnings) logger.warn(w);
  if (errors.length) {
    const msg = `Refusing to boot — invalid environment:\n  - ${errors.join("\n  - ")}`;
    logger.error(msg);
    throw new Error(msg);
  }
  return config;
}
