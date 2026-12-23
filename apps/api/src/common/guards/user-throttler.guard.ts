import { Injectable } from "@nestjs/common";
import { ThrottlerGuard } from "@nestjs/throttler";

/**
 * Per-user rate-limit guard. Authenticated requests are tracked by JWT subject
 * (req.user.sub) so the limit applies per-account regardless of IP; anonymous
 * requests fall back to the source IP. Pair with a tighter `@Throttle(...)` on
 * the AI handlers; the global per-IP ThrottlerGuard still applies everywhere.
 */
@Injectable()
export class UserThrottlerGuard extends ThrottlerGuard {
  protected async getTracker(req: Record<string, unknown>): Promise<string> {
    const user = req.user as { sub?: string } | undefined;
    return user?.sub ?? (req.ip as string);
  }
}
