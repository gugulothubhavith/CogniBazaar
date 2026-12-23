import { Injectable } from "@nestjs/common";
import { statSync } from "node:fs";
import * as os from "node:os";
import { join } from "node:path";

export interface SystemSnapshot {
  cpuCount: number;
  loadAvg1: number;
  memTotal: number;
  memFree: number;
  memUsedPct: number;
  rssMb: number;
  heapUsedMb: number;
  uptimeSec: number;
  eventLoopLagMs: number;
  storage: { dbFileMb: number };
}

const MB = 1024 * 1024;
const r2 = (n: number): number => Math.round(n * 100) / 100;

// Live host/process resource snapshot. Never throws — fs probes are guarded.
@Injectable()
export class SystemService {
  private lagMs = 0;

  constructor() {
    // Sample event-loop lag once per tick: the drift of a 0ms timer.
    const sample = () => {
      const start = Date.now();
      setTimeout(() => {
        this.lagMs = Math.max(0, Date.now() - start);
        sample();
      }, 0);
    };
    sample();
  }

  getSystem(): SystemSnapshot {
    const mem = process.memoryUsage();
    const memTotal = os.totalmem();
    const memFree = os.freemem();
    const memUsedPct = memTotal > 0 ? r2(((memTotal - memFree) / memTotal) * 100) : 0;

    let dbFileMb = 0;
    try {
      const st = statSync(join(process.cwd(), "prisma", "dev.db"));
      dbFileMb = r2(st.size / MB);
    } catch {
      dbFileMb = 0; // db file missing — report 0 rather than throwing.
    }

    return {
      cpuCount: os.cpus().length,
      loadAvg1: r2(os.loadavg()[0]),
      memTotal: r2(memTotal / MB),
      memFree: r2(memFree / MB),
      memUsedPct,
      rssMb: r2(mem.rss / MB),
      heapUsedMb: r2(mem.heapUsed / MB),
      uptimeSec: Math.round(process.uptime()),
      eventLoopLagMs: this.lagMs,
      storage: { dbFileMb },
    };
  }
}
