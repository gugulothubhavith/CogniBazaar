import { Injectable } from "@nestjs/common";

/**
 * Heuristic fraud / bot risk scorer (0–100). Deterministic, no external calls —
 * a real risk signal from login velocity, device novelty, and request shape.
 * Swap for an ML model behind the same `score()` signature later.
 */
@Injectable()
export class FraudService {
  score(input: {
    recentFailures?: number;
    newDevice?: boolean;
    userAgent?: string | null;
    ip?: string | null;
    success?: boolean;
  }): { riskScore: number; level: "low" | "medium" | "high"; reasons: string[] } {
    let risk = 0;
    const reasons: string[] = [];
    const fails = input.recentFailures ?? 0;

    if (fails >= 5) {
      risk += 45;
      reasons.push(`${fails} failed attempts in the last few minutes`);
    } else if (fails >= 2) {
      risk += 20;
      reasons.push(`${fails} recent failed attempts`);
    }
    if (input.newDevice) {
      risk += 20;
      reasons.push("sign-in from a new device");
    }
    if (!input.userAgent) {
      risk += 18;
      reasons.push("missing User-Agent (possible bot)");
    }
    if (!input.ip) {
      risk += 5;
      reasons.push("no client IP");
    }
    if (input.success === false) {
      risk += 10;
      reasons.push("invalid credentials");
    }

    risk = Math.max(0, Math.min(100, risk));
    const level = risk >= 60 ? "high" : risk >= 30 ? "medium" : "low";
    return { riskScore: risk, level, reasons };
  }
}
