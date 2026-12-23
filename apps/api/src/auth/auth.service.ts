import { createHash, randomBytes, randomUUID } from "node:crypto";
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  UnauthorizedException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { JwtService } from "@nestjs/jwt";
import { Prisma } from "@prisma/client";
import type { User } from "@prisma/client";
import { AuditService } from "../audit/audit.service";
import { CacheService } from "../cache/cache.service";
import { authzKey } from "../common/guards/jwt-auth.guard";
import { DeliveryService } from "../notifications/delivery.service";
import { deviceLabel } from "./device-label";
import { PrismaService } from "../prisma/prisma.service";
import { FraudService } from "../security/fraud.service";
import { PasswordPolicyService } from "../security/password-policy.service";
import { PasswordService } from "../security/password.service";
import { TwoFactorService } from "../security/two-factor.service";
import { SettingsService } from "../settings/settings.service";
import type { LoginDto, RegisterDto } from "./dto";
import { EmailOtpService } from "./email-otp.service";
import { PasswordResetService } from "./password-reset.service";

type Actor = { sub: string; role: string; email?: string };

type LoginCtx = { ip?: string | null; userAgent?: string | null };

/** Distinct OTP purpose so a sign-in code cannot be replayed as a verification code. */
const LOGIN_OTP_PURPOSE = "login";

/** Purpose tag for the one-time code that carries an OAuth sign-in back to the storefront. */
const OAUTH_HANDOFF = "oauth_handoff";

/** Codes are stored hashed, so a database read cannot be replayed as a sign-in. */
const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");

// Account lockout: after N consecutive failures, block sign-in for a cool-off window.
const LOCK_THRESHOLD = 5;
const LOCK_MINUTES = 15;

/** Days between requesting deletion and the data actually being purged. */
const DELETION_GRACE_DAYS = 30;

@Injectable()
export class AuthService {
  private readonly log = new Logger("Auth");
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    private readonly fraud: FraudService,
    private readonly twoFactor: TwoFactorService,
    private readonly password: PasswordService,
    private readonly passwordPolicy: PasswordPolicyService,
    private readonly audit: AuditService,
    private readonly emailOtp: EmailOtpService,
    private readonly passwordReset: PasswordResetService,
    private readonly delivery: DeliveryService,
    private readonly settings: SettingsService,
    private readonly cache: CacheService,
  ) {}

  /**
   * @param deviceId Device this session belongs to, when the caller knows it.
   *   Stored on the refresh token so "sign out this device" can revoke the
   *   session rather than only hiding the device from a list.
   */
  private async issueTokens(user: User, deviceId?: string | null) {
    const accessToken = await this.jwt.signAsync(
      { sub: user.id, role: user.role, email: user.email },
      {
        secret: this.config.get<string>("JWT_ACCESS_SECRET"),
        expiresIn: this.config.get<string>("JWT_ACCESS_TTL") ?? "900s",
      },
    );
    // Refresh tokens carry a unique jti tracked in the DB so they can be rotated
    // on use and revoked individually (stolen-token containment).
    const jti = randomUUID();
    const refreshTtl = this.config.get<string>("JWT_REFRESH_TTL") ?? "7d";
    const refreshToken = await this.jwt.signAsync(
      { sub: user.id, role: user.role, email: user.email, jti },
      { secret: this.config.get<string>("JWT_REFRESH_SECRET"), expiresIn: refreshTtl },
    );
    await this.prisma.refreshToken.create({
      data: {
        jti,
        userId: user.id,
        deviceId: deviceId ?? null,
        expiresAt: new Date(Date.now() + this.ttlMs(refreshTtl)),
      },
    });
    return { accessToken, refreshToken };
  }

  /** Refresh-token lifetime in ms, so the refresh cookie can be given the same bound. */
  refreshTtlMs(): number {
    return this.ttlMs(this.config.get<string>("JWT_REFRESH_TTL") ?? "7d");
  }

  /** Parse a JWT-style TTL ("900s" | "15m" | "7d" | "12h") into milliseconds. */
  private ttlMs(ttl: string): number {
    const m = /^(\d+)\s*([smhd])$/.exec(ttl.trim());
    if (!m) return 7 * 24 * 3600 * 1000;
    const n = Number(m[1]);
    const unit = { s: 1e3, m: 6e4, h: 36e5, d: 864e5 }[m[2] as "s" | "m" | "h" | "d"];
    return n * unit;
  }

  private safe(user: User) {
    const { passwordHash, twoFactorSecret, ...rest } = user;
    return rest;
  }


  /** Recent failed-login count for velocity-based risk (last 10 minutes). */
  private async recentFailures(userId: string): Promise<number> {
    const since = new Date(Date.now() - 10 * 60 * 1000);
    return this.prisma.loginEvent.count({
      where: { userId, success: false, createdAt: { gte: since } },
    });
  }

  /** Write a LoginEvent and (on success) upsert the device. Returns the risk. */
  private async recordLogin(
    userId: string,
    opts: { ctx: LoginCtx; method: string; success: boolean },
  ) {
    const ua = opts.ctx.userAgent ?? null;
    const ip = opts.ctx.ip ?? null;
    const [failures, knownDevice] = await Promise.all([
      this.recentFailures(userId),
      ua
        ? this.prisma.device.findFirst({ where: { userId, userAgent: ua } })
        : Promise.resolve(null),
    ]);
    const risk = this.fraud.score({
      recentFailures: failures,
      newDevice: !knownDevice,
      userAgent: ua,
      ip,
      success: opts.success,
    });

    await this.prisma.loginEvent.create({
      data: {
        userId,
        ip,
        userAgent: ua,
        method: opts.method,
        success: opts.success,
        riskScore: risk.riskScore,
        reasons: JSON.stringify(risk.reasons),
      },
    });

    let deviceId: string | null = null;
    if (opts.success && ua) {
      if (knownDevice) {
        await this.prisma.device.update({
          where: { id: knownDevice.id },
          data: { lastSeen: new Date(), ip },
        });
        deviceId = knownDevice.id;
      } else {
        const created = await this.prisma.device.create({
          data: { userId, label: deviceLabel(ua), userAgent: ua, ip },
        });
        deviceId = created.id;
      }
    }
    return { ...risk, deviceId };
  }

  /**
   * Revoke every live session belonging to one of a user's devices.
   *
   * Scoped by userId as well as deviceId so a guessed or stale device id from
   * another account cannot be used to sign that account out.
   */
  async revokeDeviceSessions(userId: string, deviceId: string): Promise<number> {
    const res = await this.prisma.refreshToken.updateMany({
      where: { userId, deviceId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    return res.count;
  }

  /** Revoke every live session except the ones on `keepDeviceId`. */
  async revokeOtherDeviceSessions(userId: string, keepDeviceId: string | null): Promise<number> {
    const res = await this.prisma.refreshToken.updateMany({
      where: {
        userId,
        revokedAt: null,
        ...(keepDeviceId ? { NOT: { deviceId: keepDeviceId } } : {}),
      },
      data: { revokedAt: new Date() },
    });
    return res.count;
  }

  async register(dto: RegisterDto, ctx: LoginCtx = {}) {
    const existing = await this.prisma.user.findUnique({ where: { email: dto.email } });
    if (existing) throw new ConflictException("Email already registered");

    // Checked before the account row is written, so a rejected password cannot
    // leave a half-created user behind. Throws 400 listing every problem.
    this.passwordPolicy.assertValid(dto.password, { email: dto.email, name: dto.name });
    const user = await this.prisma.user.create({
      data: {
        email: dto.email,
        passwordHash: await this.password.hash(dto.password),
        name: dto.name,
        role: dto.role === "seller" ? "seller" : "customer",
      },
    });
    // Seller sign-up: also provision a pending Seller profile from the business
    // details. A failure here must not break account creation.
    if (dto.role === "seller") {
      try {
        await this.createSellerProfile(user, dto);
      } catch {
        // swallow — the user account is created regardless; admin can fix later.
      }
    }

    // Email verification gate: no tokens until the OTP is confirmed. The code
    // send is best-effort — a mail-provider outage must not orphan the account
    // (the user can hit /auth/resend-otp, and login re-sends automatically).
    try {
      await this.emailOtp.send(user);
    } catch {
      // cooldown/provider errors — resend path recovers.
    }
    return { verificationRequired: true as const, email: user.email };
  }

  /** Confirm the emailed OTP, mark the account verified and issue tokens. */
  async verifyEmail(email: string, code: string, ctx: LoginCtx = {}) {
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user) throw new UnauthorizedException("Invalid code");
    if (user.status === "suspended")
      throw new ForbiddenException("This account has been suspended.");

    if (!user.emailVerifiedAt) {
      await this.emailOtp.verify(user.id, code);
      await this.prisma.user.update({
        where: { id: user.id },
        data: { emailVerifiedAt: new Date() },
      });
      // Welcome mail is a courtesy — never block verification on it.
      try {
        await this.delivery.deliver(
          "email",
          user.id,
          "Welcome to CogniBazaar",
          "Your email is verified and your account is ready. Happy shopping!",
        );
      } catch {
        // best-effort only
      }
    } else {
      // Already verified (e.g. double submit) — still require a valid code so
      // this endpoint can never be used to mint tokens from an email alone.
      await this.emailOtp.verify(user.id, code);
    }

    const otpLogin = await this.recordLogin(user.id, { ctx, method: "email_otp", success: true });
    return { user: this.safe(user), ...(await this.issueTokens(user, otpLogin.deviceId)) };
  }

  /** Re-send the verification code. Response is uniform (no account enumeration). */
  async resendOtp(email: string) {
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (user && !user.emailVerifiedAt) {
      await this.emailOtp.send(user); // throws 429 inside the cooldown window
    }
    return { ok: true };
  }

  /** Create the pending Seller row that backs a freshly-registered seller account. */
  private async createSellerProfile(user: User, dto: RegisterDto) {
    const displayName = dto.businessName || dto.name;

    // categorySlug must reference an existing category; fall back to a real one.
    let categorySlug = dto.categorySlug || "electronics";
    const requested = await this.prisma.category.findUnique({ where: { slug: categorySlug } });
    if (!requested) {
      const first = await this.prisma.category.findFirst({ select: { slug: true } });
      if (first) categorySlug = first.slug;
    }

    const base = this.slugify(displayName);
    const data = {
      userId: user.id,
      name: displayName,
      categorySlug,
      status: "pending",
      email: user.email,
      phone: dto.phone,
      gstin: dto.gstin,
      description: dto.description,
      region: dto.region,
      addressLine: dto.addressLine,
      city: dto.city,
      state: dto.state,
      pincode: dto.pincode,
      pan: dto.pan,
      website: dto.website,
    };

    // Retry with a numeric suffix on unique-slug collision (P2002).
    for (let attempt = 0; attempt < 25; attempt++) {
      const slug = attempt === 0 ? base : `${base}-${attempt + 1}`;
      try {
        return await this.prisma.seller.create({ data: { ...data, slug } });
      } catch (e) {
        if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") continue;
        throw e;
      }
    }
    return this.prisma.seller.create({ data: { ...data, slug: `${base}-${Date.now()}` } });
  }

  private slugify(name: string): string {
    return (
      name
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "") || "seller"
    );
  }

  async login(dto: LoginDto, ctx: LoginCtx = {}) {
    const user = await this.prisma.user.findUnique({ where: { email: dto.email } });

    // Account lockout: refuse before doing expensive hash work.
    if (user?.lockedUntil && user.lockedUntil > new Date()) {
      const mins = Math.ceil((user.lockedUntil.getTime() - Date.now()) / 60000);
      throw new ForbiddenException(`Account locked. Try again in ${mins} minute(s).`);
    }

    // Suspended accounts can never sign in. An account merely *pending deletion*
    // is different: signing in successfully is the clearest signal the owner
    // wants it back, so it is allowed through and restored below.
    if (user?.status === "suspended") {
      throw new ForbiddenException("This account has been suspended.");
    }

    const passwordOk = user ? await this.password.verify(dto.password, user.passwordHash) : false;
    if (!user || !passwordOk) {
      if (user) {
        await this.registerFailure(user.id, user.failedLoginCount);
        await this.recordLogin(user.id, { ctx, method: "password", success: false });
      }
      throw new UnauthorizedException("Invalid email or password");
    }

    // Email verification gate: valid credentials but unverified email → send a
    // fresh code and signal the client to show the OTP step (mirrors 2FA_REQUIRED).
    if (!user.emailVerifiedAt && !user.oauthProvider) {
      try {
        await this.emailOtp.send(user);
      } catch {
        // inside the resend cooldown — the previous code is still valid.
      }
      throw new UnauthorizedException("EMAIL_VERIFICATION_REQUIRED");
    }

    // ── Second factor ──
    // TOTP when the account has an authenticator enrolled; otherwise an emailed
    // code, if the operator has required one. Social sign-ins never reach here:
    // the provider already authenticated the user, so demanding a second factor
    // we control would add friction without adding assurance.
    if (user.twoFactorEnabled) {
      if (!dto.token) {
        // Signal the client to collect a code; not counted as a failed credential.
        throw new UnauthorizedException("2FA_REQUIRED");
      }
      if (!this.twoFactor.verify(dto.token, user.twoFactorSecret ?? "")) {
        await this.registerFailure(user.id, user.failedLoginCount);
        await this.recordLogin(user.id, { ctx, method: "2fa", success: false });
        throw new UnauthorizedException("Invalid 2FA code");
      }
    } else if (await this.loginOtpRequired()) {
      if (!dto.token) {
        try {
          await this.emailOtp.send(user, LOGIN_OTP_PURPOSE);
        } catch {
          // Inside the resend cooldown — the previous code is still valid.
        }
        throw new UnauthorizedException("LOGIN_OTP_REQUIRED");
      }
      try {
        await this.emailOtp.verify(user.id, dto.token, LOGIN_OTP_PURPOSE);
      } catch (err) {
        await this.registerFailure(user.id, user.failedLoginCount);
        await this.recordLogin(user.id, { ctx, method: "email_otp", success: false });
        throw err;
      }
    }

    // Success: clear lockout state and transparently upgrade legacy bcrypt hashes.
    const data: { failedLoginCount: number; lockedUntil: null; passwordHash?: string } = {
      failedLoginCount: 0,
      lockedUntil: null,
    };
    if (this.password.needsRehash(user.passwordHash)) {
      data.passwordHash = await this.password.hash(dto.password);
    }
    await this.prisma.user.update({ where: { id: user.id }, data });

    // A successful sign-in during the grace window cancels the deletion.
    if (user.deletionScheduledAt) {
      await this.cancelDeletion(user.id);
    }

    const risk = await this.recordLogin(user.id, {
      ctx,
      method: user.twoFactorEnabled ? "2fa" : "password",
      success: true,
    });
    return {
      user: this.safe(user),
      ...(await this.issueTokens(user, risk.deviceId)),
      risk: { score: risk.riskScore, level: risk.level },
    };
  }

  /**
   * Whether a password sign-in must be followed by an emailed code.
   *
   * Operator-controlled (`login_otp_required`) rather than hardcoded: it is a
   * real friction/assurance trade-off, and a marketplace may want it on for
   * staff and off for shoppers. Defaults to OFF so enabling it is a deliberate
   * decision rather than a surprise after an upgrade.
   */
  private async loginOtpRequired(): Promise<boolean> {
    try {
      const v = await this.settings.get<{ enabled?: boolean }>("login_otp_required");
      return v?.enabled === true;
    } catch {
      // A settings read must never block sign-in.
      return false;
    }
  }

  /** Bump the failure counter and arm the lockout once the threshold is crossed. */
  private async registerFailure(userId: string, current: number) {
    const next = current + 1;
    await this.prisma.user.update({
      where: { id: userId },
      data: {
        failedLoginCount: next,
        ...(next >= LOCK_THRESHOLD
          ? { lockedUntil: new Date(Date.now() + LOCK_MINUTES * 60 * 1000) }
          : {}),
      },
    });
  }

  /** Find-or-create a user from a verified OAuth profile, then issue a session. */
  async oauthLogin(provider: string, email: string, name: string, ctx: LoginCtx = {}) {
    let user = await this.prisma.user.findUnique({ where: { email } });
    if (!user) {
      user = await this.prisma.user.create({
        data: {
          email,
          name,
          // Random unusable password — the account signs in via OAuth.
          passwordHash: await this.password.hash(
            `oauth:${provider}:${Date.now()}:${Math.random()}`,
          ),
          role: "customer",
          oauthProvider: provider,
          // The provider already verified this email — no OTP round-trip.
          emailVerifiedAt: new Date(),
        },
      });
    } else if (!user.emailVerifiedAt) {
      // Provider-verified email satisfies our verification requirement.
      user = await this.prisma.user.update({
        where: { id: user.id },
        data: { emailVerifiedAt: new Date() },
      });
    }
    const oauthLogin = await this.recordLogin(user.id, { ctx, method: "oauth", success: true });
    return { user: this.safe(user), ...(await this.issueTokens(user, oauthLogin.deviceId)) };
  }

  /**
   * Find-or-create the user, then hand the browser a one-time code instead of a
   * session.
   *
   * The provider redirects the browser back to us, so whatever the callback
   * returns ends up in the address bar and in browser history. Putting tokens
   * there — even in the URL fragment — leaves working credentials lying around
   * in history, in any screenshot, and in anything the user pastes. So the
   * redirect carries a single-use code that is worthless on its own, and the
   * storefront trades it for the session over POST.
   */
  async oauthHandoff(provider: string, email: string, name: string, ctx: LoginCtx = {}) {
    const session = await this.oauthLogin(provider, email, name, ctx);
    const code = randomBytes(32).toString("hex");
    await this.prisma.emailOtp.create({
      data: {
        userId: session.user.id,
        codeHash: sha256(code),
        purpose: OAUTH_HANDOFF,
        // Long enough for a redirect, short enough that an intercepted code is
        // almost certainly already dead.
        expiresAt: new Date(Date.now() + 2 * 60 * 1000),
      },
    });
    return code;
  }

  /** Trade a one-time OAuth code for the real session. Single use. */
  async redeemOAuthHandoff(code: string, ctx: LoginCtx = {}) {
    const record = await this.prisma.emailOtp.findFirst({
      where: {
        codeHash: sha256(code.trim()),
        purpose: OAUTH_HANDOFF,
        consumedAt: null,
        expiresAt: { gt: new Date() },
      },
    });
    if (!record) {
      throw new UnauthorizedException("This sign-in link has expired. Please try again.");
    }
    // Consume before issuing, and only if it is still unconsumed, so two
    // concurrent redemptions cannot both mint a session.
    const claimed = await this.prisma.emailOtp.updateMany({
      where: { id: record.id, consumedAt: null },
      data: { consumedAt: new Date() },
    });
    if (claimed.count === 0) {
      throw new UnauthorizedException("This sign-in link has already been used.");
    }

    const user = await this.prisma.user.findUnique({ where: { id: record.userId } });
    if (!user) throw new UnauthorizedException();
    const oauthLogin = await this.recordLogin(user.id, { ctx, method: "oauth", success: true });
    return { user: this.safe(user), ...(await this.issueTokens(user, oauthLogin.deviceId)) };
  }

  /**
   * Self-service password change.
   *
   * Requires the current password so a stolen access token alone cannot lock the
   * owner out. On success every OTHER session is revoked — if the change was
   * prompted by a suspected compromise, leaving the attacker's refresh token
   * alive would defeat the point.
   */
  async changePassword(userId: string, currentPassword: string, newPassword: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new UnauthorizedException();

    const ok = await this.password.verify(currentPassword, user.passwordHash);
    if (!ok) throw new UnauthorizedException("Your current password is incorrect.");

    this.passwordPolicy.assertValid(newPassword, { email: user.email, name: user.name });

    // Reusing the existing password is not a change; say so rather than
    // silently accepting it.
    if (await this.password.verify(newPassword, user.passwordHash)) {
      throw new BadRequestException("Choose a password you haven't used on this account.");
    }

    await this.prisma.user.update({
      where: { id: user.id },
      data: {
        passwordHash: await this.password.hash(newPassword),
        failedLoginCount: 0,
        lockedUntil: null,
      },
    });

    // A provisioned staff account is inert until its temporary password is
    // rotated — this is the rotation, so lift the block. `updateMany` rather
    // than `update` because most users have no staff profile and `update`
    // would throw on the missing row.
    await this.prisma.staffProfile.updateMany({
      where: { userId: user.id, mustChangePassword: true },
      data: { mustChangePassword: false },
    });

    await this.revokeAllTokens(user.id);

    await this.audit.record({
      actor: { id: user.id, email: user.email, role: user.role },
      action: "user.password.change",
      entity: "User",
      entityId: user.id,
      summary: "Password changed by the account owner",
    });

    // Security notice is a courtesy — never fail the change because mail is down.
    try {
      await this.delivery.deliver(
        "email",
        user.id,
        "Your CogniBazaar password was changed",
        "The password on your account was just changed, and you have been signed out " +
          "everywhere else. If this wasn't you, reset your password immediately and contact support.",
      );
    } catch {
      // best-effort
    }

    return { changed: true as const, signedOutOtherSessions: true as const };
  }

  /**
   * Start a password reset.
   *
   * Always resolves the same way regardless of whether the address is
   * registered — a different response, status code or timing would turn this
   * endpoint into an account-enumeration oracle.
   */
  async forgotPassword(email: string) {
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (user && user.status !== "suspended") {
      try {
        await this.passwordReset.request(user);
      } catch {
        // Mail failures must not change the response shape.
      }
    }
    return {
      ok: true as const,
      message: "If that address has an account, a reset link is on its way.",
    };
  }

  /** Complete a reset with the emailed single-use token. */
  async resetPassword(email: string, token: string, newPassword: string) {
    const user = await this.prisma.user.findUnique({ where: { email } });
    // Uniform error: a distinct "no such account" leaks which addresses exist.
    const invalid = new UnauthorizedException("This reset link is invalid or has expired.");
    if (!user) throw invalid;
    if (user.status === "suspended")
      throw new ForbiddenException("This account has been suspended.");

    if (!(await this.passwordReset.consume(user.id, token))) throw invalid;

    this.passwordPolicy.assertValid(newPassword, { email: user.email, name: user.name });

    await this.prisma.user.update({
      where: { id: user.id },
      data: {
        passwordHash: await this.password.hash(newPassword),
        failedLoginCount: 0,
        lockedUntil: null,
        // Completing a reset proves control of the mailbox, so an account that
        // never finished email verification is verified by this.
        emailVerifiedAt: user.emailVerifiedAt ?? new Date(),
      },
    });
    await this.revokeAllTokens(user.id);

    await this.audit.record({
      actor: { id: user.id, email: user.email, role: user.role },
      action: "user.password.reset",
      entity: "User",
      entityId: user.id,
      summary: "Password reset via emailed token",
    });

    return { reset: true as const };
  }

  async refresh(token: string) {
    let payload: { sub: string; jti?: string };
    try {
      payload = await this.jwt.verifyAsync(token, {
        secret: this.config.get<string>("JWT_REFRESH_SECRET"),
      });
    } catch {
      throw new UnauthorizedException("Invalid refresh token");
    }
    if (!payload.jti) throw new UnauthorizedException("Invalid refresh token");

    // Read the device before consuming the row, so the rotated token can inherit
    // it. Without this the session's device link survived exactly one rotation:
    // the replacement token had deviceId null, so "sign out this device" then
    // matched nothing and reported zero revoked sessions while the device stayed
    // signed in. A refreshed session is the same session on the same device.
    const existing = await this.prisma.refreshToken.findUnique({
      where: { jti: payload.jti },
      select: { deviceId: true },
    });

    // Atomically consume (revoke) this jti — fails if already used/revoked, which
    // also detects refresh-token replay. Rotation issues a fresh jti each time.
    const consumed = await this.prisma.refreshToken.updateMany({
      where: { jti: payload.jti, revokedAt: null, expiresAt: { gt: new Date() } },
      data: { revokedAt: new Date() },
    });
    if (consumed.count === 0)
      throw new UnauthorizedException("Refresh token expired or already used");

    const user = await this.prisma.user.findUnique({ where: { id: payload.sub } });
    if (!user) throw new UnauthorizedException("Invalid refresh token");
    if (user.status === "suspended") throw new ForbiddenException("Account suspended");
    return this.issueTokens(user, existing?.deviceId ?? null);
  }

  /** Revoke all of a user's refresh tokens (logout-everywhere / on suspend). */
  async revokeAllTokens(userId: string) {
    await this.prisma.refreshToken.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  // ── GDPR / DPDP: data portability (export) + right to erasure (delete) ──

  /** Export everything we hold about the requesting user (right to access). */
  async exportData(userId: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException("User not found");
    const [orders, addresses, reviews, devices, loginEvents, notifications] = await Promise.all([
      this.prisma.order.findMany({ where: { userId }, include: { items: true } }),
      this.prisma.address.findMany({ where: { userId } }),
      this.prisma.review.findMany({ where: { userId } }),
      this.prisma.device.findMany({ where: { userId } }),
      this.prisma.loginEvent.findMany({
        where: { userId },
        orderBy: { createdAt: "desc" },
        take: 100,
      }),
      this.prisma.notification.findMany({ where: { userId } }),
    ]);
    return {
      exportedAt: new Date(),
      user: this.safe(user),
      orders,
      addresses,
      reviews,
      devices,
      loginEvents,
      notifications,
    };
  }

  /**
   * Request account deletion (right to erasure), with a grace window.
   *
   * The account is frozen immediately — sessions revoked, sign-in blocked — but
   * the data is not purged for 30 days. Erasure is irreversible, and the two
   * cases that matter are an accidental click and a coerced deletion; a grace
   * window costs nothing and makes both recoverable.
   *
   * Refuses while an order is still in flight: a customer must not lose access
   * to an order they are still owed, and deleting the buyer mid-fulfilment
   * leaves the seller with an unresolvable shipment.
   */
  async requestDeletion(userId: string, currentPassword: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException("User not found");

    // Reauthenticate: an unattended session must not be able to delete an
    // account. OAuth-only accounts have no usable password, so they are exempt.
    if (!user.oauthProvider) {
      if (!(await this.password.verify(currentPassword, user.passwordHash))) {
        throw new UnauthorizedException("Your password is incorrect.");
      }
    }

    const openOrders = await this.prisma.order.count({
      where: { userId, status: { notIn: ["delivered", "cancelled", "refunded"] } },
    });
    if (openOrders > 0) {
      throw new BadRequestException(
        `You have ${openOrders} order(s) still in progress. ` +
          "You can delete your account once they're delivered or cancelled.",
      );
    }

    const scheduledAt = new Date(Date.now() + DELETION_GRACE_DAYS * 24 * 60 * 60 * 1000);
    await this.prisma.user.update({
      where: { id: userId },
      data: {
        deletionRequestedAt: new Date(),
        deletionScheduledAt: scheduledAt,
        // Freeze immediately so the account cannot be used during the window.
        status: "pending_deletion",
      },
    });
    await this.revokeAllTokens(userId);

    await this.audit.record({
      actor: { id: userId, email: user.email, role: user.role },
      action: "user.delete.request",
      entity: "User",
      entityId: userId,
      summary: `Deletion requested; scheduled for ${scheduledAt.toISOString()}`,
      meta: { scheduledAt },
    });

    try {
      const base = (process.env.PUBLIC_WEB_URL ?? "http://localhost:3000").replace(/\/$/, "");
      await this.delivery.deliver(
        "email",
        userId,
        "Your CogniBazaar account is scheduled for deletion",
        `Your account will be permanently deleted on ${scheduledAt.toDateString()}. ` +
          `Changed your mind? <a href="${base}/login">Sign in</a> before then to cancel — ` +
          "signing in restores your account automatically.<br><br>" +
          "If you didn't request this, sign in immediately and change your password.",
      );
    } catch {
      // best-effort
    }

    return { scheduled: true as const, scheduledAt, graceDays: DELETION_GRACE_DAYS };
  }

  /**
   * Cancel a pending deletion. Called explicitly, and implicitly whenever a
   * frozen account successfully signs in — proving control of the credentials
   * is the clearest possible signal the owner wants the account back.
   */
  async cancelDeletion(userId: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException("User not found");
    if (!user.deletionScheduledAt) return { cancelled: false as const, reason: "not scheduled" };

    await this.prisma.user.update({
      where: { id: userId },
      data: { deletionRequestedAt: null, deletionScheduledAt: null, status: "active" },
    });
    await this.audit.record({
      actor: { id: userId, email: user.email, role: user.role },
      action: "user.delete.cancel",
      entity: "User",
      entityId: userId,
      summary: "Pending account deletion cancelled",
    });
    return { cancelled: true as const };
  }

  /**
   * Purge accounts whose grace window has elapsed. Driven by the scheduler.
   *
   * Invoices are deliberately NOT deleted: tax law requires retaining them for
   * years, and they are a record of the seller's supply as much as the buyer's
   * purchase. The personal data inside them is anonymised instead, which
   * satisfies erasure without destroying a statutory record.
   */
  async purgeDueDeletions(): Promise<{ purged: number }> {
    const due = await this.prisma.user.findMany({
      where: { deletionScheduledAt: { lte: new Date() } },
      select: { id: true, email: true, role: true },
    });

    let purged = 0;
    for (const user of due) {
      try {
        await this.hardDelete(user.id);
        await this.audit.record({
          actor: null,
          action: "user.delete.purge",
          entity: "User",
          entityId: user.id,
          summary: `Purged after the ${DELETION_GRACE_DAYS}-day grace window elapsed`,
        });
        purged++;
      } catch (err) {
        // One bad row must not stop the rest of the batch.
        this.log.error(`could not purge user ${user.id}: ${(err as Error).message}`);
      }
    }
    return { purged };
  }

  /** Irreversibly remove a user's personal data. Used by the scheduled purge. */
  private async hardDelete(userId: string): Promise<void> {
    await this.revokeAllTokens(userId);
    // Anonymise rather than delete the statutory records tied to this user.
    await this.prisma.documentRecord.updateMany({
      where: { userId },
      data: { userId: null },
    });
    await this.prisma.$transaction([
      this.prisma.paymentIntent.deleteMany({ where: { userId } }),
      this.prisma.priceAlert.deleteMany({ where: { userId } }),
      this.prisma.complaint.deleteMany({ where: { userId } }),
      this.prisma.notification.deleteMany({ where: { userId } }),
      this.prisma.user.delete({ where: { id: userId } }),
    ]);
  }

  /** Admin-only: list every account (without password hashes). */
  async listUsers() {
    const users = await this.prisma.user.findMany({
      orderBy: { createdAt: "asc" },
      include: {
        seller: { select: { name: true, slug: true } },
        _count: { select: { orders: true } },
      },
    });
    return users.map(({ passwordHash, twoFactorSecret, ...rest }) => rest);
  }

  /** Admin-only: change a user's role (RBAC management) with an audit entry. */
  async setUserRole(id: string, role: string, actor: Actor, ip?: string | null) {
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user) throw new NotFoundException("User not found");
    const updated = await this.prisma.user.update({ where: { id }, data: { role } });
    await this.audit.record({
      actor: { id: actor.sub, email: actor.email, role: actor.role },
      action: "user.role.change",
      entity: "User",
      entityId: id,
      summary: `Role ${user.role} → ${role} for ${user.email}`,
      meta: { from: user.role, to: role },
      ip,
    });
    return this.safe(updated);
  }

  /** Admin-only: suspend or reactivate an account with an audit entry. */
  async setUserStatus(id: string, status: string, actor: Actor, ip?: string | null) {
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user) throw new NotFoundException("User not found");
    const updated = await this.prisma.user.update({ where: { id }, data: { status } });
    // Suspension has to end the session, not just block the next sign-in.
    // `refresh` already refuses a suspended account, but without this the
    // holder kept every refresh token they had — and, more importantly, an
    // access token stays valid until it expires. Revoking here closes the
    // refresh path immediately; JwtAuthGuard closes the access path.
    if (status === "suspended") {
      await this.revokeAllTokens(id);
    }
    // Drop the cached authorization facts so the change lands on the very next
    // request instead of after the cache TTL. Also covers reinstatement, which
    // would otherwise leave the account locked out for up to 30s.
    await this.cache.del(authzKey(id));
    await this.audit.record({
      actor: { id: actor.sub, email: actor.email, role: actor.role },
      action: "user.status.change",
      entity: "User",
      entityId: id,
      summary: `Status ${user.status} → ${status} for ${user.email}`,
      meta: { from: user.status, to: status },
      ip,
    });
    return this.safe(updated);
  }

  async me(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: { seller: true },
    });
    if (!user) throw new UnauthorizedException();
    const { passwordHash, twoFactorSecret, ...rest } = user;
    return rest;
  }

  /** Self-service profile update (name/phone only — email needs re-verification). */
  async updateMe(userId: string, dto: { name?: string; phone?: string }) {
    const data: { name?: string; phone?: string | null } = {};
    if (dto.name !== undefined) data.name = dto.name.trim();
    if (dto.phone !== undefined) data.phone = dto.phone.trim() || null;
    const user = await this.prisma.user.update({
      where: { id: userId },
      data,
      include: { seller: true },
    });
    const { passwordHash, twoFactorSecret, ...rest } = user;
    return rest;
  }
}
