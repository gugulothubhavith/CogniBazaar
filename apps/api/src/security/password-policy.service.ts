import { BadRequestException, Injectable } from "@nestjs/common";

/**
 * Password strength policy, enforced on every path that sets a password:
 * registration, self-service change, and reset-by-email.
 *
 * The rules are deliberately about *resistance to guessing* rather than
 * ceremony. Length dominates — a 16-character passphrase beats an 8-character
 * one with a symbol bolted on — so the minimum is 12 and there is no maximum
 * short of a DoS guard. Composition rules are kept because they are what users
 * and auditors expect, but they are not the load-bearing part.
 *
 * The checks that actually matter here are the contextual ones: a password
 * containing the account's own email or name is trivially guessable by anyone
 * targeting that account, and the top-N leaked passwords are the first thing
 * any credential-stuffing run tries.
 */

/** OWASP-aligned minimum. */
const MIN_LENGTH = 12;

/**
 * Argon2 hashing cost scales with input length, so an unbounded password is a
 * cheap denial-of-service. 128 is far above any legitimate passphrase.
 */
const MAX_LENGTH = 128;

/**
 * The passwords that appear at the top of every breach corpus, plus the
 * obvious brand-specific guesses. Not a substitute for a full k-anonymity
 * check against a breach API, but it removes the trivially-cracked tail at
 * zero latency and with no third-party dependency.
 */
const COMMON_PASSWORDS = new Set(
  [
    "password",
    "password1",
    "password123",
    "passw0rd",
    "123456",
    "12345678",
    "123456789",
    "1234567890",
    "qwerty",
    "qwerty123",
    "qwertyuiop",
    "abc123",
    "letmein",
    "welcome",
    "welcome1",
    "admin",
    "administrator",
    "iloveyou",
    "monkey",
    "dragon",
    "sunshine",
    "princess",
    "football",
    "baseball",
    "master",
    "login",
    "starwars",
    "whatever",
    "trustno1",
    "changeme",
    "secret",
    "india123",
    "cognibazaar",
    "cognibazaar1",
    "cognibazaar123",
  ].map((p) => p.toLowerCase()),
);

/** Sequences that make a password predictable regardless of composition. */
const KEYBOARD_RUNS = ["qwerty", "asdfgh", "zxcvbn", "12345", "09876", "abcdef"];

export interface PasswordContext {
  email?: string;
  name?: string;
}

export interface PasswordAssessment {
  valid: boolean;
  /** Human-readable problems, safe to show the user. */
  errors: string[];
  /** 0-4, for a client-side strength meter. Advisory only. */
  score: number;
}

@Injectable()
export class PasswordPolicyService {
  /**
   * Assess a password without throwing — used by the strength endpoint that
   * backs the client-side meter.
   */
  assess(password: string, ctx: PasswordContext = {}): PasswordAssessment {
    const errors: string[] = [];
    const pw = password ?? "";

    if (pw.length < MIN_LENGTH) {
      errors.push(`Use at least ${MIN_LENGTH} characters.`);
    }
    if (pw.length > MAX_LENGTH) {
      errors.push(`Use at most ${MAX_LENGTH} characters.`);
    }
    if (!/[a-z]/.test(pw)) errors.push("Include a lowercase letter.");
    if (!/[A-Z]/.test(pw)) errors.push("Include an uppercase letter.");
    if (!/[0-9]/.test(pw)) errors.push("Include a number.");
    // Anything that is not a letter, digit or whitespace counts — restricting
    // to a fixed symbol list only teaches users to pick "!" every time.
    if (!/[^A-Za-z0-9\s]/.test(pw)) errors.push("Include a special character.");

    const lower = pw.toLowerCase();

    if (COMMON_PASSWORDS.has(lower)) {
      errors.push("This is one of the most commonly used passwords. Choose something else.");
    }
    if (KEYBOARD_RUNS.some((run) => lower.includes(run))) {
      errors.push("Avoid keyboard sequences like “qwerty” or “12345”.");
    }
    // Three or more of the same character in a row ("aaa") adds no entropy.
    if (/(.)\1{2,}/.test(pw)) {
      errors.push("Avoid repeating the same character three or more times.");
    }

    for (const problem of this.contextualProblems(lower, ctx)) errors.push(problem);

    return { valid: errors.length === 0, errors, score: this.score(pw, errors.length === 0) };
  }

  /** Assess and throw a 400 with every problem listed. Used on write paths. */
  assertValid(password: string, ctx: PasswordContext = {}): void {
    const result = this.assess(password, ctx);
    if (!result.valid) throw new BadRequestException(result.errors);
  }

  /**
   * Reject passwords built from the account's own identifiers.
   *
   * Someone targeting a specific account starts with their email and name, so
   * "alex@example.com" → "Alex2026!" is materially weaker than its
   * composition suggests.
   */
  private contextualProblems(lowerPassword: string, ctx: PasswordContext): string[] {
    const problems: string[] = [];
    const tokens = new Set<string>();

    if (ctx.email) {
      const local = ctx.email.split("@")[0]?.toLowerCase() ?? "";
      // Split on separators so "alex.smith" contributes both parts.
      for (const part of local.split(/[._\-+0-9]+/)) {
        if (part.length >= 4) tokens.add(part);
      }
    }
    if (ctx.name) {
      for (const part of ctx.name.toLowerCase().split(/\s+/)) {
        if (part.length >= 4) tokens.add(part);
      }
    }

    for (const token of tokens) {
      if (lowerPassword.includes(token)) {
        problems.push("Don't use your name or email address in your password.");
        break;
      }
    }
    return problems;
  }

  /**
   * A 0-4 strength score for the client meter.
   *
   * Length-weighted on purpose: a long passphrase that satisfies the rules
   * should read as stronger than a 12-character minimum-compliant string.
   */
  private score(pw: string, passesRules: boolean): number {
    if (!passesRules) return pw.length >= 8 ? 1 : 0;
    let score = 2;
    if (pw.length >= 16) score++;
    if (pw.length >= 20 && new Set(pw).size >= 12) score++;
    return Math.min(4, score);
  }
}
