import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { Injectable, Logger } from "@nestjs/common";

// ── Tamper-evident signing for documents ──
// verifyHash → public lookup/verification key (printed in QR + barcode).
// signature  → secret HMAC over the payload (the "digital signature").
@Injectable()
export class SignService {
  private readonly secret = SignService.resolveSecret();

  // Require a real signing secret in production; fall back to a clearly-insecure
  // dev key (with a warning) only outside production so local runs still work.
  // Env validation also enforces DOC_SIGNING_SECRET at boot in production.
  private static resolveSecret(): string {
    const s = process.env.DOC_SIGNING_SECRET;
    if (s && s.length >= 16) return s;
    if (process.env.NODE_ENV === "production") {
      throw new Error("DOC_SIGNING_SECRET must be set (>=16 chars) in production");
    }
    new Logger("SignService").warn(
      "DOC_SIGNING_SECRET not set — using an INSECURE dev signing key (non-production only)",
    );
    return "cognibazaar-dev-signing-key-INSECURE";
  }

  // Public verification key: first 32 hex chars of sha256(stable payload), CBV-prefixed.
  verifyHash(payloadObj: unknown): string {
    const json = this.stableStringify(payloadObj);
    const hex = createHash("sha256").update(json).digest("hex").slice(0, 32).toUpperCase();
    return `CBV-${hex}`;
  }

  // Digital signature: HMAC-sha256 over the stable payload using the server secret.
  sign(payloadObj: unknown): string {
    const json = this.stableStringify(payloadObj);
    return createHmac("sha256", this.secret).update(json).digest("hex");
  }

  // Recompute + timing-safe compare the supplied signature.
  verify(payloadObj: unknown, signature: string): boolean {
    const expected = this.sign(payloadObj);
    if (!signature || signature.length !== expected.length) return false;
    try {
      return timingSafeEqual(Buffer.from(expected, "utf8"), Buffer.from(signature, "utf8"));
    } catch {
      return false;
    }
  }

  // Deterministic JSON: sort object keys recursively so the hash is stable.
  private stableStringify(value: unknown): string {
    const seen = new WeakSet<object>();
    const walk = (val: unknown): unknown => {
      if (val === null || typeof val !== "object") return val;
      // Normalize Dates to ISO so the signature matches whether computed over the
      // live object (Date instances) or the JSON-round-tripped payload (strings).
      if (val instanceof Date) return val.toISOString();
      if (seen.has(val as object)) return null; // guard against cycles
      seen.add(val as object);
      if (Array.isArray(val)) return val.map(walk);
      const obj = val as Record<string, unknown>;
      const out: Record<string, unknown> = {};
      for (const key of Object.keys(obj).sort()) out[key] = walk(obj[key]);
      return out;
    };
    return JSON.stringify(walk(value));
  }
}
