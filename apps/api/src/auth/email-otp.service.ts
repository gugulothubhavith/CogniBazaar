import { createHash, randomInt, timingSafeEqual } from "node:crypto";
import { BadRequestException, HttpException, HttpStatus, Injectable, Logger } from "@nestjs/common";
import { DeliveryService } from "../notifications/delivery.service";
import { PrismaService } from "../prisma/prisma.service";

const OTP_TTL_MINUTES = 10;
const MAX_VERIFY_ATTEMPTS = 5;
const RESEND_COOLDOWN_SECONDS = 60;

/**
 * Email verification codes: crypto-random 6 digits, stored hashed, 10-minute
 * expiry, max 5 verify attempts per code, 60s resend cooldown. Delivery goes
 * through the Resend adapter; without RESEND_API_KEY the code is logged
 * server-side so local/dev flows stay testable.
 */
@Injectable()
export class EmailOtpService {
  private readonly log = new Logger("EmailOtp");

  constructor(
    private readonly prisma: PrismaService,
    private readonly delivery: DeliveryService,
  ) {}

  private hash(userId: string, code: string): string {
    return createHash("sha256").update(`${userId}:${code}`).digest("hex");
  }

  private hashesMatch(a: string, b: string): boolean {
    const ba = Buffer.from(a, "hex");
    const bb = Buffer.from(b, "hex");
    return ba.length === bb.length && timingSafeEqual(ba, bb);
  }

  /** Generate + email a fresh code, invalidating any previous active codes. */
  async send(user: { id: string; email: string }, purpose = "verify_email"): Promise<void> {
    const latest = await this.prisma.emailOtp.findFirst({
      where: { userId: user.id, purpose, consumedAt: null },
      orderBy: { createdAt: "desc" },
    });
    if (latest && Date.now() - latest.createdAt.getTime() < RESEND_COOLDOWN_SECONDS * 1000) {
      throw new HttpException(
        "Please wait a minute before requesting another code.",
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const code = String(randomInt(0, 1_000_000)).padStart(6, "0");

    // One active code at a time — retire older unconsumed codes.
    await this.prisma.emailOtp.updateMany({
      where: { userId: user.id, purpose, consumedAt: null },
      data: { consumedAt: new Date() },
    });
    await this.prisma.emailOtp.create({
      data: {
        userId: user.id,
        codeHash: this.hash(user.id, code),
        purpose,
        expiresAt: new Date(Date.now() + OTP_TTL_MINUTES * 60 * 1000),
      },
    });

    const result = await this.delivery.deliver(
      "email",
      user.id,
      "Your CogniBazaar verification code",
      `Your verification code is <strong>${code}</strong>. It expires in ${OTP_TTL_MINUTES} minutes. ` +
        "If you didn't request this, you can ignore this email.",
    );
    if (!result.sent) {
      // Dev fallback (no RESEND_API_KEY): surface the code in server logs only.
      this.log.warn(`OTP for ${user.email} (email not sent — ${result.reason}): ${code}`);
    }
  }

  /** Check a submitted code; throws on any failure, consumes the code on success. */
  async verify(userId: string, code: string, purpose = "verify_email"): Promise<void> {
    const otp = await this.prisma.emailOtp.findFirst({
      where: { userId, purpose, consumedAt: null },
      orderBy: { createdAt: "desc" },
    });
    if (!otp) throw new BadRequestException("No active code. Please request a new one.");
    if (otp.expiresAt < new Date()) {
      throw new BadRequestException("This code has expired. Please request a new one.");
    }
    if (otp.attempts >= MAX_VERIFY_ATTEMPTS) {
      throw new BadRequestException("Too many incorrect attempts. Please request a new code.");
    }
    if (!this.hashesMatch(otp.codeHash, this.hash(userId, code))) {
      await this.prisma.emailOtp.update({
        where: { id: otp.id },
        data: { attempts: { increment: 1 } },
      });
      throw new BadRequestException("Incorrect code. Please try again.");
    }
    await this.prisma.emailOtp.update({
      where: { id: otp.id },
      data: { consumedAt: new Date() },
    });
  }
}
