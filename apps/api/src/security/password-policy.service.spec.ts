import { BadRequestException } from "@nestjs/common";
import { PasswordPolicyService } from "./password-policy.service";

describe("PasswordPolicyService", () => {
  const policy = new PasswordPolicyService();

  /** Satisfies every composition rule and is not contextual or common. */
  const STRONG = "Kfj7#vqLa2!Xzp";

  describe("composition rules", () => {
    it("accepts a password meeting every rule", () => {
      const r = policy.assess(STRONG);
      expect(r.valid).toBe(true);
      expect(r.errors).toEqual([]);
    });

    it("requires at least 12 characters", () => {
      expect(policy.assess("Ab1!xyzQ").errors).toContain("Use at least 12 characters.");
    });

    it("rejects an over-long password, which is a hashing DoS", () => {
      const r = policy.assess(`${"A1!b".repeat(40)}x`);
      expect(r.errors.some((e) => e.includes("at most"))).toBe(true);
    });

    it("requires each character class", () => {
      expect(policy.assess("kfj7#vqla2!xzp").errors).toContain("Include an uppercase letter.");
      expect(policy.assess("KFJ7#VQLA2!XZP").errors).toContain("Include a lowercase letter.");
      expect(policy.assess("Kfjs#vqLax!Xzp").errors).toContain("Include a number.");
      expect(policy.assess("Kfj7vqLa2Xzpab").errors).toContain("Include a special character.");
    });

    it("accepts any non-alphanumeric as a special character, not a fixed list", () => {
      // Restricting to a fixed symbol set only teaches everyone to pick "!".
      expect(policy.assess("Kfj7§vqLa2×Xzp").valid).toBe(true);
    });
  });

  describe("guessability", () => {
    it("rejects the most common leaked passwords", () => {
      for (const pw of ["password123", "Password123", "qwerty123", "cognibazaar123"]) {
        expect(policy.assess(pw).valid).toBe(false);
      }
    });

    it("rejects keyboard runs even when the composition passes", () => {
      const r = policy.assess("Aqwerty1234!Z");
      expect(r.errors.some((e) => e.includes("keyboard sequences"))).toBe(true);
    });

    it("rejects three or more repeated characters", () => {
      const r = policy.assess("Kfj7#vaaaLa2!X");
      expect(r.errors.some((e) => e.includes("repeating the same character"))).toBe(true);
    });
  });

  describe("contextual rules", () => {
    it("rejects a password containing the email local-part", () => {
      const r = policy.assess("Alex#2026x!", { email: "alex@example.com" });
      expect(r.errors).toContain("Don't use your name or email address in your password.");
    });

    it("splits a dotted local-part into separate tokens", () => {
      const r = policy.assess("Jordan#99xZ!", { email: "jordan.lee@example.com" });
      expect(r.valid).toBe(false);
    });

    it("rejects a password containing the account name", () => {
      const r = policy.assess("Sharma#2026aZ!", { name: "Aarav Sharma" });
      expect(r.errors).toContain("Don't use your name or email address in your password.");
    });

    it("ignores short tokens that would match almost anything", () => {
      // A 3-letter name must not blocklist every password containing it.
      expect(policy.assess(STRONG, { name: "Raj" }).valid).toBe(true);
    });

    it("is case-insensitive about the match", () => {
      expect(policy.assess("ALEX#2026xZ!", { email: "alex@example.com" }).valid).toBe(false);
    });
  });

  describe("assertValid", () => {
    it("throws with every problem listed", () => {
      try {
        policy.assertValid("short");
        throw new Error("should have thrown");
      } catch (e) {
        expect(e).toBeInstanceOf(BadRequestException);
        const body = (e as BadRequestException).getResponse() as { message: string[] };
        expect(body.message.length).toBeGreaterThan(1);
      }
    });

    it("does not throw for a valid password", () => {
      expect(() => policy.assertValid(STRONG)).not.toThrow();
    });
  });

  describe("score", () => {
    it("scores a failing password at or below 1", () => {
      expect(policy.assess("password").score).toBeLessThanOrEqual(1);
    });

    it("rewards length over bolted-on symbols", () => {
      const short = policy.assess(STRONG).score;
      const long = policy.assess("Kfj7#vqLa2!XzpQw9$mTb3").score;
      expect(long).toBeGreaterThan(short);
    });

    it("never exceeds 4", () => {
      expect(policy.assess("Kfj7#vqLa2!XzpQw9$mTb3nR5^cD8").score).toBeLessThanOrEqual(4);
    });
  });
});
