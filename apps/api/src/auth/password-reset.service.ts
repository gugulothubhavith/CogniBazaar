import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { Injectable, Logger } from "@nestjs/common";
import { DeliveryService } from "../notifications/delivery.service";
import { PrismaService } from "../prisma/prisma.service";

/**
 * Password-reset tokens.
 *
 * Stored in the same `EmailOtp` table as email verification codes, under a
 * distinct `purpose`, because the requirements are identical: single use,
 * short-lived, hashed at rest, attempt-capped. Reusing the table keeps one
 * expiry/cleanup path instead of two.
 *
 * A reset token is *not* a 6-digit code. Six digits is fine for a code the user
 * already proved they can receive, but a reset token is a bearer credential
 * that grants account takeover — so it is 32 random bytes, delivered as a link.
 */

const PURPOSE = "reset_password";
const TOKEN_TTL_MINUTES = 15;
const RESEND_COOLDOWN_SECONDS = 60;

@Injectable()
export class PasswordResetService {
  private readonly log = new Logger("PasswordReset");

  constructor(
    private readonly prisma: PrismaService,
    private readonly delivery: DeliveryService,
  ) {}

  private hash(userId: string, token: string): string {
    return createHash("sha256").update(`${userId}:${token}`).digest("hex");
  }

  private matches(a: string, b: string): boolean {
    const ba = Buffer.from(a, "hex");
    const bb = Buffer.from(b, "hex");
    return ba.length === bb.length && timingSafeEqual(ba, bb);
  }

  /**
   * Issue a reset link and email it.
   *
   * Silently does nothing inside the resend cooldown rather than throwing 429:
   * a different response for "too soon" would tell an attacker the address
   * exists. The caller's response is uniform either way.
   */
  async request(user: { id: string; email: string; name: string }): Promise<void> {
    const latest = await this.prisma.emailOtp.findFirst({
      where: { userId: user.id, purpose: PURPOSE, consumedAt: null },
      orderBy: { createdAt: "desc" },
    });
    if (latest && Date.now() - latest.createdAt.getTime() < RESEND_COOLDOWN_SECONDS * 1000) {
      this.log.debug(`reset requested again within cooldown for user ${user.id}`);
      return;
    }

    const token = randomBytes(32).toString("base64url");

    // One live token at a time — requesting a new link must invalidate the old.
    await this.prisma.emailOtp.updateMany({
      where: { userId: user.id, purpose: PURPOSE, consumedAt: null },
      data: { consumedAt: new Date() },
    });
    await this.prisma.emailOtp.create({
      data: {
        userId: user.id,
        codeHash: this.hash(user.id, token),
        purpose: PURPOSE,
        expiresAt: new Date(Date.now() + TOKEN_TTL_MINUTES * 60 * 1000),
      },
    });

    const base = (process.env.PUBLIC_WEB_URL ?? "http://localhost:3000").replace(/\/$/, "");
    const link = `${base}/reset-password?email=${encodeURIComponent(user.email)}&token=${token}`;

    await this.delivery.deliver(
      "email",
      user.id,
      "Reset your CogniBazaar password",
      `We received a request to reset the password for your account. ` +
        `<a href="${link}">Choose a new password</a>. This link expires in ${TOKEN_TTL_MINUTES} minutes ` +
        "and can be used once.<br><br>" +
        "If you didn't request this, you can ignore this email — your password has not changed.",
    );
  }

  /**
   * Consume a token. Returns true only for a token that is unexpired, unused
   * and matches. Marks it consumed on success so it cannot be replayed.
   */
  async consume(userId: string, token: string): Promise<boolean> {
    const record = await this.prisma.emailOtp.findFirst({
      where: { userId, purpose: PURPOSE, consumedAt: null },
      orderBy: { createdAt: "desc" },
    });
    if (!record) return false;

    if (record.expiresAt.getTime() < Date.now()) {
      await this.prisma.emailOtp.update({
        where: { id: record.id },
        data: { consumedAt: new Date() },
      });
      return false;
    }

    // Cap attempts so a token cannot be brute-forced within its 15-minute life.
    if (record.attempts >= 5) {
      await this.prisma.emailOtp.update({
        where: { id: record.id },
        data: { consumedAt: new Date() },
      });
      return false;
    }

    if (!this.matches(record.codeHash, this.hash(userId, token))) {
      await this.prisma.emailOtp.update({
        where: { id: record.id },
        data: { attempts: record.attempts + 1 },
      });
      return false;
    }

    await this.prisma.emailOtp.update({
      where: { id: record.id },
      data: { consumedAt: new Date() },
    });
    return true;
  }
}
