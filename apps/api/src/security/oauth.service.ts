import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";

/**
 * Google OAuth 2.0 (Authorization Code flow), implemented with native fetch —
 * no passport dependency. Env-gated: `enabled` is false until GOOGLE_CLIENT_ID,
 * GOOGLE_CLIENT_SECRET and GOOGLE_CALLBACK_URL are set, so the rest of the app
 * runs without it.
 */
@Injectable()
export class OAuthService {
  private readonly logger = new Logger("OAuthService");
  private readonly clientId: string;
  private readonly clientSecret: string;
  private readonly callbackUrl: string;
  private readonly stateSecret: string;

  constructor(config: ConfigService) {
    this.clientId = (config.get<string>("GOOGLE_CLIENT_ID") ?? "").trim();
    this.clientSecret = (config.get<string>("GOOGLE_CLIENT_SECRET") ?? "").trim();
    this.callbackUrl = (
      config.get<string>("GOOGLE_CALLBACK_URL") ??
      "http://localhost:4000/api/security/oauth/google/callback"
    ).trim();
    this.stateSecret = (config.get<string>("JWT_ACCESS_SECRET") ?? "oauth-state-dev-secret").trim();
  }

  /** Create a signed, time-limited CSRF state token (stateless; verified on callback). */
  createState(): string {
    const body = `${randomBytes(16).toString("hex")}.${Date.now().toString(36)}`;
    const sig = createHmac("sha256", this.stateSecret).update(body).digest("hex").slice(0, 32);
    return `${body}.${sig}`;
  }

  /** Verify the state's HMAC signature + freshness (10 min) — blocks forged/replayed callbacks. */
  verifyState(state: string | undefined): boolean {
    if (!state) return false;
    const parts = state.split(".");
    if (parts.length !== 3) return false;
    const body = `${parts[0]}.${parts[1]}`;
    const expected = createHmac("sha256", this.stateSecret).update(body).digest("hex").slice(0, 32);
    if (parts[2].length !== expected.length) return false;
    try {
      if (!timingSafeEqual(Buffer.from(parts[2]), Buffer.from(expected))) return false;
    } catch {
      return false;
    }
    const age = Date.now() - Number.parseInt(parts[1], 36);
    return age >= 0 && age < 10 * 60_000;
  }

  get enabled(): boolean {
    return Boolean(this.clientId && this.clientSecret);
  }

  authUrl(state: string): string {
    const params = new URLSearchParams({
      client_id: this.clientId,
      redirect_uri: this.callbackUrl,
      response_type: "code",
      scope: "openid email profile",
      state,
      access_type: "online",
      prompt: "consent",
    });
    return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
  }

  async exchangeCode(code: string): Promise<{ email: string; name: string }> {
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: this.clientId,
        client_secret: this.clientSecret,
        redirect_uri: this.callbackUrl,
        grant_type: "authorization_code",
      }),
    });
    if (!tokenRes.ok) {
      this.logger.warn(`Google token exchange failed: ${tokenRes.status}`);
      throw new Error("OAuth token exchange failed");
    }
    const tok = (await tokenRes.json()) as { access_token?: string };
    if (!tok.access_token) throw new Error("OAuth token missing");

    const userRes = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
      headers: { Authorization: `Bearer ${tok.access_token}` },
    });
    if (!userRes.ok) throw new Error("OAuth userinfo failed");
    const u = (await userRes.json()) as { email?: string; name?: string };
    if (!u.email) throw new Error("OAuth profile missing email");
    return { email: u.email, name: u.name ?? u.email.split("@")[0] };
  }
}
