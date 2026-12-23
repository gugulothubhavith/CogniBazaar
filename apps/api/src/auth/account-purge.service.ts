import { Injectable, Logger, type OnModuleDestroy, type OnModuleInit } from "@nestjs/common";
import { AuthService } from "./auth.service";

/**
 * Purges accounts whose 30-day deletion grace window has elapsed.
 *
 * A plain interval rather than a cron dependency: the job is idempotent, the
 * exact minute it runs is irrelevant, and `purgeDueDeletions` selects by
 * `deletionScheduledAt <= now` so a missed tick simply catches up on the next
 * one. Adding a scheduling library for one daily sweep would be more moving
 * parts than the problem warrants.
 *
 * Note for multi-instance deployments: every instance runs this. That is safe —
 * the purge is idempotent and a row already gone is skipped — but it does mean
 * N duplicate queries a day. If that ever matters, gate it behind a Redis lock.
 */

const INTERVAL_MS = 24 * 60 * 60 * 1000;
/** Delay the first run so it never competes with application startup. */
const STARTUP_DELAY_MS = 60 * 1000;

@Injectable()
export class AccountPurgeService implements OnModuleInit, OnModuleDestroy {
  private readonly log = new Logger("AccountPurge");
  private timer: NodeJS.Timeout | null = null;
  private startupTimer: NodeJS.Timeout | null = null;

  constructor(private readonly auth: AuthService) {}

  onModuleInit(): void {
    this.startupTimer = setTimeout(() => {
      void this.sweep();
      this.timer = setInterval(() => void this.sweep(), INTERVAL_MS);
      // Do not hold the process open purely for this timer.
      this.timer.unref?.();
    }, STARTUP_DELAY_MS);
    this.startupTimer.unref?.();
  }

  onModuleDestroy(): void {
    if (this.startupTimer) clearTimeout(this.startupTimer);
    if (this.timer) clearInterval(this.timer);
  }

  private async sweep(): Promise<void> {
    try {
      const { purged } = await this.auth.purgeDueDeletions();
      if (purged > 0) this.log.log(`purged ${purged} account(s) past the grace window`);
    } catch (err) {
      // Never let a sweep failure take down the process.
      this.log.error(`purge sweep failed: ${(err as Error).message}`);
    }
  }
}
