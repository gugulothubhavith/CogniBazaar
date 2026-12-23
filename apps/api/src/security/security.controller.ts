import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  NotFoundException,
  Param,
  Post,
  Query,
  Req,
  Res,
  UnauthorizedException,
  UseGuards,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import type { Request, Response } from "express";
import { AuthService } from "../auth/auth.service";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import { JwtAuthGuard } from "../common/guards/jwt-auth.guard";
import { PrismaService } from "../prisma/prisma.service";
import { DeviceLabelDto, TwoFactorTokenDto } from "./dto";
import { OAuthService } from "./oauth.service";
import { SocialOAuthService, type SocialProvider } from "./social-oauth.service";
import { TwoFactorService } from "./two-factor.service";

@ApiTags("security")
@Controller("security")
export class SecurityController {
  constructor(
    private readonly auth: AuthService,
    private readonly twoFactor: TwoFactorService,
    private readonly oauth: OAuthService,
    private readonly social: SocialOAuthService,
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  // ── Two-factor (TOTP) ──
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Get("2fa/status")
  async twoFactorStatus(@CurrentUser("sub") userId: string) {
    const u = await this.prisma.user.findUnique({ where: { id: userId }, select: { twoFactorEnabled: true } });
    return { enabled: Boolean(u?.twoFactorEnabled) };
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Post("2fa/setup")
  async twoFactorSetup(@CurrentUser("sub") userId: string) {
    const u = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!u) throw new NotFoundException("User not found");
    const secret = this.twoFactor.generateSecret();
    await this.prisma.user.update({ where: { id: userId }, data: { twoFactorSecret: secret } });
    const otpauthUrl = this.twoFactor.otpauthUrl(u.email, secret);
    return { secret, otpauthUrl, qr: await this.twoFactor.qr(otpauthUrl) };
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Post("2fa/enable")
  async twoFactorEnable(@CurrentUser("sub") userId: string, @Body() dto: TwoFactorTokenDto) {
    const u = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!u?.twoFactorSecret) throw new BadRequestException("Run 2FA setup first");
    if (!this.twoFactor.verify(dto.token, u.twoFactorSecret)) throw new UnauthorizedException("Invalid code");
    await this.prisma.user.update({ where: { id: userId }, data: { twoFactorEnabled: true } });
    return { enabled: true };
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Post("2fa/disable")
  async twoFactorDisable(@CurrentUser("sub") userId: string, @Body() dto: TwoFactorTokenDto) {
    const u = await this.prisma.user.findUnique({ where: { id: userId } });
    if (u?.twoFactorEnabled && (!u.twoFactorSecret || !this.twoFactor.verify(dto.token, u.twoFactorSecret))) {
      throw new UnauthorizedException("Invalid code");
    }
    await this.prisma.user.update({
      where: { id: userId },
      data: { twoFactorEnabled: false, twoFactorSecret: null },
    });
    return { enabled: false };
  }

  // ── Login history + device management ──
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Get("login-history")
  async loginHistory(@CurrentUser("sub") userId: string) {
    const rows = await this.prisma.loginEvent.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: 20,
    });
    return rows.map((r) => ({
      id: r.id,
      ip: r.ip,
      userAgent: r.userAgent,
      method: r.method,
      success: r.success,
      riskScore: r.riskScore,
      reasons: this.safeJson(r.reasons),
      createdAt: r.createdAt,
    }));
  }

  /**
   * Every device that has signed into this account, newest activity first.
   *
   * `current` is resolved from the requesting user agent so the owner can tell
   * which row is the browser they are reading this on — without it, "sign out"
   * is a coin flip and people lock themselves out of the page they are using.
   *
   * `activeSessions` is the count of live refresh tokens. A device with none is
   * already signed out and is shown as history rather than as a way in.
   */
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Get("devices")
  async devices(@CurrentUser("sub") userId: string, @Req() req: Request) {
    const ua = req.headers["user-agent"] ?? null;
    const rows = await this.prisma.device.findMany({
      where: { userId },
      orderBy: { lastSeen: "desc" },
      include: {
        _count: {
          select: { sessions: { where: { revokedAt: null, expiresAt: { gt: new Date() } } } },
        },
      },
    });
    // Only the most recently seen match is "current": the same browser string is
    // shared by every Chrome-on-Windows install, so an older row with an
    // identical agent must not also claim to be this session.
    const currentId = rows.find((d) => ua && d.userAgent === ua)?.id ?? null;
    return rows.map((d) => ({
      id: d.id,
      label: d.label,
      userAgent: d.userAgent,
      ip: d.ip,
      trusted: d.trusted,
      lastSeen: d.lastSeen,
      createdAt: d.createdAt,
      activeSessions: d._count.sessions,
      current: d.id === currentId,
    }));
  }

  /**
   * Sign a device out and forget it.
   *
   * This used to delete the Device row only, which changed what the list showed
   * and nothing else — the device's refresh token stayed valid, so a lost phone
   * kept its session after the owner had "removed" it. The session is revoked
   * first; the row is dropped afterwards.
   */
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Delete("devices/:id")
  async removeDevice(@CurrentUser("sub") userId: string, @Param("id") id: string) {
    const device = await this.prisma.device.findFirst({ where: { id, userId } });
    if (!device) throw new NotFoundException("Device not found");
    const revoked = await this.auth.revokeDeviceSessions(userId, id);
    await this.prisma.device.deleteMany({ where: { id, userId } });
    return { ok: true, revokedSessions: revoked };
  }

  /**
   * Sign out everywhere except the browser making this request — the control
   * someone reaches for the moment they think an account is compromised.
   */
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Post("devices/sign-out-others")
  async signOutOtherDevices(@CurrentUser("sub") userId: string, @Req() req: Request) {
    const ua = req.headers["user-agent"] ?? null;
    const current = ua
      ? await this.prisma.device.findFirst({
          where: { userId, userAgent: ua },
          orderBy: { lastSeen: "desc" },
        })
      : null;
    const revoked = await this.auth.revokeOtherDeviceSessions(userId, current?.id ?? null);
    await this.prisma.device.deleteMany({
      where: { userId, ...(current ? { NOT: { id: current.id } } : {}) },
    });
    return { ok: true, revokedSessions: revoked };
  }

  /** Name a device, so a list of "Chrome on Windows" becomes tellable apart. */
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Post("devices/:id/label")
  async renameDevice(
    @CurrentUser("sub") userId: string,
    @Param("id") id: string,
    @Body() dto: DeviceLabelDto,
  ) {
    const label = dto.label.trim();
    if (!label) throw new BadRequestException("Give the device a name");
    const res = await this.prisma.device.updateMany({
      where: { id, userId },
      data: { label: label.slice(0, 60) },
    });
    if (res.count === 0) throw new NotFoundException("Device not found");
    return { ok: true, label: label.slice(0, 60) };
  }

  // ── Google OAuth (env-gated) ──
  @Get("oauth/google")
  googleUrl() {
    if (!this.oauth.enabled) return { enabled: false };
    return { enabled: true, url: this.oauth.authUrl(this.oauth.createState()) };
  }

  @Get("oauth/google/callback")
  async googleCallback(
    @Query("code") code: string,
    @Query("state") state: string,
    @Req() req: Request,
    @Res() res: Response,
  ) {
    if (!this.oauth.enabled) throw new BadRequestException("Google OAuth is not configured");
    if (!code) throw new BadRequestException("Missing authorization code");
    if (!this.oauth.verifyState(state)) throw new BadRequestException("Invalid or expired OAuth state (CSRF check)");
    const { email, name } = await this.oauth.exchangeCode(code);
    const handoff = await this.auth.oauthHandoff("google", email, name, {
      ip: req.ip,
      userAgent: req.headers["user-agent"],
    });
    return res.redirect(this.handoffUrl(handoff));
  }

  /**
   * Trade the one-time code from an OAuth redirect for the session.
   *
   * Split from the callback so credentials never travel in a URL: the redirect
   * carries only the code, and the tokens come back over POST where they stay
   * out of browser history.
   */
  @Post("oauth/exchange")
  exchange(@Body() body: { code?: string }, @Req() req: Request) {
    if (!body?.code) throw new BadRequestException("Missing sign-in code");
    return this.auth.redeemOAuthHandoff(body.code, {
      ip: req.ip,
      userAgent: req.headers["user-agent"],
    });
  }

  // ── Apple / Microsoft (env-gated, same shape as Google) ──

  /** Which social providers are configured, for the sign-in page to render buttons. */
  @Get("oauth/providers")
  providers() {
    return {
      google: this.oauth.enabled,
      apple: this.social.enabled("apple"),
      microsoft: this.social.enabled("microsoft"),
    };
  }

  @Get("oauth/:provider")
  socialUrl(@Param("provider") provider: string) {
    const p = this.asSocialProvider(provider);
    if (!this.social.enabled(p)) return { enabled: false };
    return { enabled: true, url: this.social.authUrl(p, this.social.createState()) };
  }

  /**
   * Callback for Apple and Microsoft.
   *
   * Apple uses `response_mode=form_post`, so the parameters arrive in the body
   * rather than the query string; both are accepted here.
   */
  @Post("oauth/:provider/callback")
  @Get("oauth/:provider/callback")
  async socialCallback(
    @Param("provider") provider: string,
    @Query("code") queryCode: string,
    @Query("state") queryState: string,
    @Body() body: { code?: string; state?: string },
    @Req() req: Request,
    @Res() res: Response,
  ) {
    const p = this.asSocialProvider(provider);
    if (!this.social.enabled(p)) {
      throw new BadRequestException(`${provider} sign-in is not configured`);
    }
    const code = queryCode || body?.code;
    const state = queryState || body?.state;
    if (!code) throw new BadRequestException("Missing authorization code");
    if (!this.social.verifyState(state)) {
      throw new BadRequestException("Invalid or expired OAuth state (CSRF check)");
    }
    const { email, name } = await this.social.exchangeCode(p, code);
    const handoff = await this.auth.oauthHandoff(p, email, name, {
      ip: req.ip,
      userAgent: req.headers["user-agent"],
    });
    return res.redirect(this.handoffUrl(handoff));
  }

  /**
   * Where to send the browser after a provider signs the user in.
   *
   * The origin comes from config, never from the request, so a crafted
   * `redirect_uri` or Host header cannot turn this into an open redirect that
   * forwards a valid sign-in code to somebody else's site.
   */
  private handoffUrl(code: string): string {
    const base = (this.config.get<string>("PUBLIC_WEB_URL") ?? "http://localhost:3000").replace(
      /\/+$/,
      "",
    );
    return `${base}/auth/callback?code=${encodeURIComponent(code)}`;
  }

  /** Reject anything that isn't a provider we implement, before touching config. */
  private asSocialProvider(value: string): SocialProvider {
    if (value === "apple" || value === "microsoft") return value;
    throw new BadRequestException(`Unknown sign-in provider "${value}"`);
  }

  private safeJson(s: string): string[] {
    try {
      return JSON.parse(s) as string[];
    } catch {
      return [];
    }
  }
}
