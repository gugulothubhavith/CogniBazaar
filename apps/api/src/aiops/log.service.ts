import { Injectable } from "@nestjs/common";

export type LogLevel = "info" | "warn" | "error";
export interface LogEntry {
  ts: number;
  level: LogLevel;
  source: string;
  message: string;
}

// In-memory ring buffer for the live SOC log stream. Bounded (cap 500) — drops
// oldest on overflow. Never touches the DB; pure hot-path observability.
@Injectable()
export class LogService {
  private static readonly CAP = 500;
  private readonly buf: LogEntry[] = [];
  private lastRca = "";

  /** Append a line; evicts the oldest over cap. Errors update the RCA hint. */
  push(level: LogLevel, source: string, message: string): void {
    this.buf.push({ ts: Date.now(), level, source, message });
    if (this.buf.length > LogService.CAP) this.buf.splice(0, this.buf.length - LogService.CAP);
    if (level === "error") this.lastRca = `${source}: ${message}`;
  }

  info(source: string, message: string): void {
    this.push("info", source, message);
  }
  warn(source: string, message: string): void {
    this.push("warn", source, message);
  }
  error(source: string, message: string): void {
    this.push("error", source, message);
  }

  /** Newest-first slice, optionally filtered by level. */
  recent(take = 100, level?: LogLevel): LogEntry[] {
    const src = level ? this.buf.filter((e) => e.level === level) : this.buf;
    return src.slice(Math.max(0, src.length - take)).reverse();
  }

  stats(): { total: number; errors: number; warns: number; lastRca: string } {
    let errors = 0;
    let warns = 0;
    for (const e of this.buf) {
      if (e.level === "error") errors++;
      else if (e.level === "warn") warns++;
    }
    return { total: this.buf.length, errors, warns, lastRca: this.lastRca };
  }
}
