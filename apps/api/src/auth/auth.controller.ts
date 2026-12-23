import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Req,
  Res,
  UseGuards,
} from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { Throttle } from "@nestjs/throttler";
import type { Request, Response } from "express";
import { clearRefreshCookie, readRefreshCookie, setRefreshCookie } from "./refresh-cookie";
import { type AuthUser, CurrentUser } from "../common/decorators/current-user.decorator";
import { Roles } from "../common/decorators/roles.decorator";
import { JwtAuthGuard } from "../common/guards/jwt-auth.guard";
import { RolesGuard } from "../common/guards/roles.guard";
import { PasswordPolicyService } from "../security/password-policy.service";
import { AuthService } from "./auth.service";
import {
  ChangePasswordDto,
  DeleteAccountDto,
  ForgotPasswordDto,
  LoginDto,
  PasswordStrengthDto,
  RefreshDto,
  RegisterDto,
  ResendOtpDto,
  ResetPasswordDto,
  UpdateMeDto,
  UpdateUserRoleDto,
  UpdateUserStatusDto,
  VerifyEmailDto,
} from "./dto";
import { PermissionsGuard } from "../rbac/permissions.guard";
import { RequirePermissions } from "../rbac/require-permissions.decorator";

function ctx(req: Request) {
  return { ip: req.ip, userAgent: req.headers["user-agent"] };
}

/** Shape returned by every route that mints a session. */
type MaybeSession = { refreshToken?: string } | unknown;

@ApiTags("auth")
@Controller("auth")
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly passwordPolicy: PasswordPolicyService,
  ) {}

  /**
   * Mirror a freshly minted refresh token into its httpOnly cookie.
   *
   * The token stays in the JSON body as well. Browsers are the only clients
   * today and they no longer persist it — but keeping the field means a
   * non-browser consumer (or a client mid-deploy that has not picked up the
   * cookie yet) still works, and `refresh` accepts either source. See
   * refresh-cookie.ts for why the cookie is the one that matters.
   */
  private issue<T extends MaybeSession>(result: T, res: Response): T {
    const token = (result as { refreshToken?: string })?.refreshToken;
    if (token) setRefreshCookie(res, token, this.auth.refreshTtlMs());
    return result;
  }

  // Tight rate limit on credential endpoints (brute-force protection).
  @Throttle({ default: { ttl: 60000, limit: 10 } })
  @Post("register")
  async register(
    @Body() dto: RegisterDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    return this.issue(await this.auth.register(dto, ctx(req)), res);
  }

  @Throttle({ default: { ttl: 60000, limit: 10 } })
  @Post("login")
  async login(
    @Body() dto: LoginDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    return this.issue(await this.auth.login(dto, ctx(req)), res);
  }

  @Throttle({ default: { ttl: 60000, limit: 10 } })
  @Post("refresh")
  async refresh(
    @Body() dto: RefreshDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    // Cookie first: it is the copy a page script cannot read, so a browser that
    // has one should never need to hand the token back through JavaScript.
    const token = readRefreshCookie(req) ?? dto.refreshToken;
    if (!token) throw new BadRequestException("No refresh token supplied");
    try {
      return this.issue(await this.auth.refresh(token), res);
    } catch (err) {
      // The token is spent, revoked or forged — drop the cookie so the browser
      // stops replaying a credential that will never work again.
      clearRefreshCookie(res);
      throw err;
    }
  }

  // Email OTP verification (registration gate). Issues the session tokens.
  @Throttle({ default: { ttl: 60000, limit: 10 } })
  @Post("verify-email")
  async verifyEmail(
    @Body() dto: VerifyEmailDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    return this.issue(await this.auth.verifyEmail(dto.email, dto.code, ctx(req)), res);
  }

  // Tighter limit: each resend triggers an outbound email.
  @Throttle({ default: { ttl: 60000, limit: 5 } })
  @Post("resend-otp")
  resendOtp(@Body() dto: ResendOtpDto) {
    return this.auth.resendOtp(dto.email);
  }

  /**
   * Advisory strength check for the sign-up / change-password meter.
   *
   * Unauthenticated because it is used before an account exists, and rate
   * limited because it accepts arbitrary strings. The real enforcement happens
   * on the write paths — this endpoint only mirrors it so the UI can show the
   * same rules as the user types.
   */
  @Throttle({ default: { ttl: 60000, limit: 30 } })
  @Post("password/strength")
  passwordStrength(@Body() dto: PasswordStrengthDto) {
    return this.passwordPolicy.assess(dto.password, { email: dto.email, name: dto.name });
  }

  /** Change the password of the signed-in account. Revokes every other session. */
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @Throttle({ default: { ttl: 60000, limit: 5 } })
  @Post("change-password")
  changePassword(@CurrentUser("sub") userId: string, @Body() dto: ChangePasswordDto) {
    return this.auth.changePassword(userId, dto.currentPassword, dto.newPassword);
  }

  /**
   * Request a reset link. Tightly limited: each call can send an email, and a
   * loose limit would make this a spam relay pointed at arbitrary addresses.
   */
  @Throttle({ default: { ttl: 60000, limit: 3 } })
  @Post("forgot-password")
  forgotPassword(@Body() dto: ForgotPasswordDto) {
    return this.auth.forgotPassword(dto.email);
  }

  /** Complete a reset with the emailed single-use token. */
  @Throttle({ default: { ttl: 60000, limit: 5 } })
  @Post("reset-password")
  resetPassword(@Body() dto: ResetPasswordDto) {
    return this.auth.resetPassword(dto.email, dto.token, dto.newPassword);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @Get("me")
  me(@CurrentUser("sub") userId: string) {
    return this.auth.me(userId);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @Patch("me")
  updateMe(@CurrentUser("sub") userId: string, @Body() dto: UpdateMeDto) {
    return this.auth.updateMe(userId, dto);
  }

  // ── GDPR / DPDP self-service ──
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @Get("me/export")
  exportData(@CurrentUser("sub") userId: string) {
    return this.auth.exportData(userId);
  }

  /**
   * Request account deletion. Freezes the account now and purges after a
   * 30-day grace window; signing in before then cancels it.
   */
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @Throttle({ default: { ttl: 60000, limit: 3 } })
  @Delete("me")
  requestDeletion(@CurrentUser("sub") userId: string, @Body() dto: DeleteAccountDto) {
    return this.auth.requestDeletion(userId, dto.currentPassword ?? "");
  }

  /** Cancel a pending deletion explicitly. */
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @Post("me/cancel-deletion")
  cancelDeletion(@CurrentUser("sub") userId: string) {
    return this.auth.cancelDeletion(userId);
  }

  // Admin-only: account management for the control plane.
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles("admin")
  @Get("users")
  @RequirePermissions("users:read")
  users() {
    return this.auth.listUsers();
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles("admin")
  @Patch("users/:id/role")
  @RequirePermissions("staff:write")
  setRole(
    @Param("id") id: string,
    @Body() dto: UpdateUserRoleDto,
    @CurrentUser() user: AuthUser,
    @Req() req: Request,
  ) {
    return this.auth.setUserRole(id, dto.role, user, req.ip);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles("admin")
  @Patch("users/:id/status")
  @RequirePermissions("users:write")
  setStatus(
    @Param("id") id: string,
    @Body() dto: UpdateUserStatusDto,
    @CurrentUser() user: AuthUser,
    @Req() req: Request,
  ) {
    return this.auth.setUserStatus(id, dto.status, user, req.ip);
  }
}
