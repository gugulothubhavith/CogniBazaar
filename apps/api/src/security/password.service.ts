import { Injectable } from "@nestjs/common";
import { Algorithm, hash, verify } from "@node-rs/argon2";
import bcrypt from "bcryptjs";

/**
 * Centralised password hashing.
 *
 * New hashes use **argon2id** (memory-hard, OWASP-recommended). Legacy bcrypt
 * hashes from the original seed still verify, so existing accounts keep working;
 * `needsRehash` lets the auth flow transparently upgrade them on next login.
 */
@Injectable()
export class PasswordService {
  // OWASP minimums for argon2id: ~19 MiB memory, 2 iterations, 1 lane.
  private readonly opts = {
    algorithm: Algorithm.Argon2id,
    memoryCost: 19_456,
    timeCost: 2,
    parallelism: 1,
  };

  hash(plain: string): Promise<string> {
    return hash(plain, this.opts);
  }

  async verify(plain: string, stored: string): Promise<boolean> {
    if (!plain || !stored) return false;
    try {
      if (stored.startsWith("$argon2")) return await verify(stored, plain);
      // Legacy bcrypt ($2a/$2b/$2y) — keep seeded/older accounts able to sign in.
      if (/^\$2[aby]\$/.test(stored)) return bcrypt.compareSync(plain, stored);
      return false;
    } catch {
      return false;
    }
  }

  /** True when a stored hash isn't argon2id and should be re-hashed after a successful login. */
  needsRehash(stored: string): boolean {
    return !stored.startsWith("$argon2");
  }
}
