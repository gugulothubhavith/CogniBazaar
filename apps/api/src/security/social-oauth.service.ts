import {
  createHmac,
  createPublicKey,
  createSign,
  createVerify,
  randomBytes,
  timingSafeEqual,
} from "node:crypto";
import { Injectable, Logger, UnauthorizedException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";

/**
 * Apple and Microsoft sign-in (OpenID Connect authorization-code flow).
 *
 * Google lives in `oauth.service.ts` and predates this; these two share a
 * generic implementation because both are standards-compliant OIDC providers
 * that differ only in endpoints and how the client is authenticated.
 *
 * The security-relevant difference from a naive integration: the `id_token` is
 * **cryptographically verified against the provider's JWKS** before its claims
 * are trusted. An unverified id_token is attacker-supplied JSON — anyone could
 * post one claiming any email address and take over that account.
 *
 * Each provider is env-gated and reports `enabled: false` until configured, so
 * the platform runs without either.
 */

export type SocialProvider = "apple" | "microsoft";

export interface SocialProfile {
  email: string;
  name: string;
}

interface JsonWebKey {
  kid: string;
  kty: string;
  n?: string;
  e?: string;
  alg?: string;
  use?: string;
}

@Injectable()
export class SocialOAuthService {
  private readonly log = new Logger("SocialOAuth");
  private readonly stateSecret: string;
  /** Cached provider signing keys, refreshed when an unknown `kid` appears. */
  private readonly jwks = new Map<SocialProvider, { keys: JsonWebKey[]; fetchedAt: number }>();

  constructor(private readonly config: ConfigService) {
    this.stateSecret = (config.get<string>("JWT_ACCESS_SECRET") ?? "oauth-state-dev-secret").trim();
  }

  // ── Configuration ──

  private cfg(provider: SocialProvider) {
    if (provider === "microsoft") {
      return {
        clientId: (this.config.get<string>("MICROSOFT_CLIENT_ID") ?? "").trim(),
        clientSecret: (this.config.get<string>("MICROSOFT_CLIENT_SECRET") ?? "").trim(),
        callbackUrl: (
          this.config.get<string>("MICROSOFT_CALLBACK_URL") ??
          "http://localhost:4000/api/security/oauth/microsoft/callback"
        ).trim(),
        tenant: (this.config.get<string>("MICROSOFT_TENANT_ID") ?? "common").trim(),
      };
    }
    return {
      clientId: (this.config.get<string>("APPLE_CLIENT_ID") ?? "").trim(),
      clientSecret: "", // Apple's is minted per request; see appleClientSecret().
      callbackUrl: (
        this.config.get<string>("APPLE_CALLBACK_URL") ??
        "http://localhost:4000/api/security/oauth/apple/callback"
      ).trim(),
      tenant: "",
    };
  }

  enabled(provider: SocialProvider): boolean {
    if (provider === "microsoft") {
      const c = this.cfg("microsoft");
      return Boolean(c.clientId && c.clientSecret);
    }
    return Boolean(
      this.config.get<string>("APPLE_CLIENT_ID") &&
        this.config.get<string>("APPLE_TEAM_ID") &&
        this.config.get<string>("APPLE_KEY_ID") &&
        this.config.get<string>("APPLE_PRIVATE_KEY"),
    );
  }

  // ── CSRF state (same scheme as the Google service) ──

  createState(): string {
    const body = `${randomBytes(16).toString("hex")}.${Date.now().toString(36)}`;
    const sig = createHmac("sha256", this.stateSecret).update(body).digest("hex").slice(0, 32);
    return `${body}.${sig}`;
  }

  verifyState(state: string | undefined): boolean {
    if (!state) return false;
    const parts = state.split(".");
    if (parts.length !== 3) return false;
    const expected = createHmac("sha256", this.stateSecret)
      .update(`${parts[0]}.${parts[1]}`)
      .digest("hex")
      .slice(0, 32);
    if (parts[2].length !== expected.length) return false;
    try {
      if (!timingSafeEqual(Buffer.from(parts[2]), Buffer.from(expected))) return false;
    } catch {
      return false;
    }
    const age = Date.now() - Number.parseInt(parts[1], 36);
    return age >= 0 && age < 10 * 60_000;
  }

  // ── Authorisation URL ──

  authUrl(provider: SocialProvider, state: string): string {
    const c = this.cfg(provider);
    if (provider === "microsoft") {
      const params = new URLSearchParams({
        client_id: c.clientId,
        redirect_uri: c.callbackUrl,
        response_type: "code",
        scope: "openid email profile",
        state,
        response_mode: "query",
      });
      return `https://login.microsoftonline.com/${c.tenant}/oauth2/v2.0/authorize?${params}`;
    }
    const params = new URLSearchParams({
      client_id: c.clientId,
      redirect_uri: c.callbackUrl,
      response_type: "code",
      scope: "name email",
      state,
      // Apple only POSTs user details when the response mode is form_post, and
      // only on the very first authorisation for a given Apple ID.
      response_mode: "form_post",
    });
    return `https://appleid.apple.com/auth/authorize?${params}`;
  }

  // ── Code exchange ──

  async exchangeCode(provider: SocialProvider, code: string): Promise<SocialProfile> {
    const c = this.cfg(provider);
    const tokenUrl =
      provider === "microsoft"
        ? `https://login.microsoftonline.com/${c.tenant}/oauth2/v2.0/token`
        : "https://appleid.apple.com/auth/token";

    const body = new URLSearchParams({
      client_id: c.clientId,
      client_secret: provider === "microsoft" ? c.clientSecret : this.appleClientSecret(),
      code,
      grant_type: "authorization_code",
      redirect_uri: c.callbackUrl,
    });

    const res = await fetch(tokenUrl, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: body.toString(),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) {
      this.log.warn(`${provider} token exchange failed (${res.status})`);
      throw new UnauthorizedException("Sign-in failed. Please try again.");
    }

    const token = (await res.json()) as { id_token?: string };
    if (!token.id_token) throw new UnauthorizedException("Sign-in failed. Please try again.");

    const claims = await this.verifyIdToken(provider, token.id_token, c.clientId);

    const email = typeof claims.email === "string" ? claims.email : "";
    if (!email) {
      // Apple lets a user hide their address; without one we cannot key an account.
      throw new UnauthorizedException(
        "Your provider did not share an email address, which we need to create your account.",
      );
    }
    // Apple sends the name only on first authorisation, and not in the id_token.
    const name = typeof claims.name === "string" && claims.name ? claims.name : email.split("@")[0];
    return { email, name };
  }

  // ── id_token verification ──

  /**
   * Verify signature, issuer, audience and expiry before trusting any claim.
   *
   * Skipping this is the classic OIDC vulnerability: the id_token arrives over
   * a channel the client can influence, so an unverified token is simply
   * attacker-controlled JSON asserting whatever email they like.
   */
  private async verifyIdToken(
    provider: SocialProvider,
    idToken: string,
    audience: string,
  ): Promise<Record<string, unknown>> {
    const [headerB64, payloadB64, signatureB64] = idToken.split(".");
    if (!headerB64 || !payloadB64 || !signatureB64) {
      throw new UnauthorizedException("Malformed sign-in token.");
    }

    const header = JSON.parse(Buffer.from(headerB64, "base64url").toString()) as {
      kid?: string;
      alg?: string;
    };
    const claims = JSON.parse(Buffer.from(payloadB64, "base64url").toString()) as Record<
      string,
      unknown
    >;

    const key = await this.signingKey(provider, header.kid ?? "");
    if (!key) throw new UnauthorizedException("Could not verify the sign-in token.");

    const publicKey = createPublicKey({ key: key as never, format: "jwk" });
    const verifier = createVerify("RSA-SHA256");
    verifier.update(`${headerB64}.${payloadB64}`);
    if (!verifier.verify(publicKey, Buffer.from(signatureB64, "base64url"))) {
      throw new UnauthorizedException("The sign-in token signature is invalid.");
    }

    const now = Math.floor(Date.now() / 1000);
    if (typeof claims.exp === "number" && claims.exp < now) {
      throw new UnauthorizedException("The sign-in token has expired.");
    }
    // Audience must be *our* client id, or a token minted for another app would
    // be accepted here.
    const aud = claims.aud;
    const audOk = Array.isArray(aud) ? aud.includes(audience) : aud === audience;
    if (!audOk) throw new UnauthorizedException("This sign-in token was issued for another app.");

    const iss = String(claims.iss ?? "");
    const issOk =
      provider === "apple"
        ? iss === "https://appleid.apple.com"
        : iss.startsWith("https://login.microsoftonline.com/");
    if (!issOk) throw new UnauthorizedException("Unexpected sign-in token issuer.");

    return claims;
  }

  /** Fetch (and cache) the provider's signing key for a given `kid`. */
  private async signingKey(provider: SocialProvider, kid: string): Promise<JsonWebKey | null> {
    const cached = this.jwks.get(provider);
    const hit = cached?.keys.find((k) => k.kid === kid);
    // Providers rotate keys, so an unknown kid means refetch rather than fail.
    if (hit) return hit;

    const url =
      provider === "apple"
        ? "https://appleid.apple.com/auth/keys"
        : `https://login.microsoftonline.com/${this.cfg("microsoft").tenant}/discovery/v2.0/keys`;
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(10_000) });
      if (!res.ok) return null;
      const body = (await res.json()) as { keys: JsonWebKey[] };
      this.jwks.set(provider, { keys: body.keys ?? [], fetchedAt: Date.now() });
      return body.keys?.find((k) => k.kid === kid) ?? null;
    } catch (err) {
      this.log.warn(`could not fetch ${provider} JWKS: ${(err as Error).message}`);
      return null;
    }
  }

  /**
   * Apple authenticates the client with a short-lived ES256 JWT rather than a
   * static secret, signed with the .p8 key downloaded from the developer portal.
   */
  private appleClientSecret(): string {
    const teamId = (this.config.get<string>("APPLE_TEAM_ID") ?? "").trim();
    const keyId = (this.config.get<string>("APPLE_KEY_ID") ?? "").trim();
    const clientId = (this.config.get<string>("APPLE_CLIENT_ID") ?? "").trim();
    // The .p8 is multi-line; env files carry it with literal \n sequences.
    const privateKey = (this.config.get<string>("APPLE_PRIVATE_KEY") ?? "").replace(/\\n/g, "\n");

    const now = Math.floor(Date.now() / 1000);
    const header = { alg: "ES256", kid: keyId, typ: "JWT" };
    const payload = {
      iss: teamId,
      iat: now,
      // Apple caps this at 6 months; 5 minutes is ample for one exchange.
      exp: now + 300,
      aud: "https://appleid.apple.com",
      sub: clientId,
    };

    const encode = (o: unknown) => Buffer.from(JSON.stringify(o)).toString("base64url");
    const signingInput = `${encode(header)}.${encode(payload)}`;

    const signer = createSign("SHA256");
    signer.update(signingInput);
    // ES256 requires the raw r||s form, not the DER encoding Node emits by default.
    const signature = signer.sign({ key: privateKey, dsaEncoding: "ieee-p1363" });
    return `${signingInput}.${signature.toString("base64url")}`;
  }
}
