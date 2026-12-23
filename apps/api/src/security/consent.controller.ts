import { Body, Controller, Get, Headers, Post, Req, UseGuards } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { Type } from "class-transformer";
import { IsIn, IsObject, IsOptional, IsString, MaxLength } from "class-validator";
import type { Request } from "express";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import { JwtAuthGuard } from "../common/guards/jwt-auth.guard";
import { OptionalJwtAuthGuard } from "../common/guards/optional-jwt-auth.guard";
import { ConsentService } from "./consent.service";

class RecordConsentDto {
  @IsIn(["accept_all", "reject_all", "custom"])
  method: "accept_all" | "reject_all" | "custom";

  /** Per-category booleans; only read when `method` is "custom". */
  @IsOptional()
  @IsObject()
  @Type(() => Object)
  choices?: Record<string, boolean>;

  /** Client-generated id so a signed-out visitor's choice survives a reload. */
  @IsOptional()
  @IsString()
  @MaxLength(64)
  anonId?: string;
}

@ApiTags("consent")
@Controller("consent")
export class ConsentController {
  constructor(private readonly consent: ConsentService) {}

  /**
   * Categories, regional regime and pre-decision defaults.
   *
   * Public and unauthenticated: the banner has to render for a first-time
   * visitor before anything else happens.
   */
  @Get("policy")
  @ApiOperation({ summary: "Consent categories and the defaults for this visitor's region" })
  policy(@Headers() headers: Record<string, unknown>) {
    return this.consent.policy(this.consent.countryFrom(headers));
  }

  /**
   * The visitor's current decision, if they have made one under this version.
   *
   * Optional auth: works for a signed-out visitor via `anonId`, and prefers the
   * account's record once they sign in.
   */
  @UseGuards(OptionalJwtAuthGuard)
  @Get("me")
  async me(
    @CurrentUser("sub") userId: string | undefined,
    @Req() req: Request,
  ) {
    const anonId = typeof req.query.anonId === "string" ? req.query.anonId : null;
    const current = await this.consent.current({ userId, anonId });
    return { current, version: this.consent.policy(null).version };
  }

  @UseGuards(OptionalJwtAuthGuard)
  @Post()
  @ApiOperation({ summary: "Record a consent decision (append-only)" })
  async record(
    @Body() dto: RecordConsentDto,
    @CurrentUser("sub") userId: string | undefined,
    @Headers() headers: Record<string, unknown>,
    @Req() req: Request,
  ) {
    const saved = await this.consent.record({
      userId,
      anonId: dto.anonId,
      method: dto.method,
      choices: dto.choices,
      country: this.consent.countryFrom(headers),
      ip: req.ip ?? null,
      userAgent: typeof headers["user-agent"] === "string" ? headers["user-agent"] : null,
    });

    // Carry an earlier signed-out decision onto the account, so signing in
    // never silently re-asks somebody who already answered.
    if (userId && dto.anonId) {
      await this.consent.claimAnonymous(userId, dto.anonId).catch(() => null);
    }
    return saved;
  }

  /** The signed-in user's own consent history — also feeds DSAR exports. */
  @UseGuards(JwtAuthGuard)
  @Get("history")
  history(@CurrentUser("sub") userId: string) {
    return this.consent.history(userId);
  }
}
