import { Injectable } from "@nestjs/common";
import { authenticator } from "otplib";
import * as QRCode from "qrcode";

/** TOTP-based MFA (RFC 6238) via otplib, with QR enrolment via qrcode. */
@Injectable()
export class TwoFactorService {
  /** New base32 shared secret to store on the user during enrolment. */
  generateSecret(): string {
    return authenticator.generateSecret();
  }

  /** otpauth:// URI an authenticator app (Google/Authy/1Password) imports. */
  otpauthUrl(account: string, secret: string): string {
    return authenticator.keyuri(account, "CogniBazaar", secret);
  }

  /** Data-URL PNG of the otpauth URI for scanning. */
  qr(otpauthUrl: string): Promise<string> {
    return QRCode.toDataURL(otpauthUrl);
  }

  /** Constant-time TOTP verification (otplib handles the window). */
  verify(token: string, secret: string): boolean {
    if (!token || !secret) return false;
    try {
      return authenticator.verify({ token: token.trim(), secret });
    } catch {
      return false;
    }
  }
}
