"use client";

import { useEffect, useState } from "react";

function endOfToday(): number {
  const d = new Date();
  d.setHours(23, 59, 59, 999);
  return d.getTime();
}

function pad(n: number) {
  return String(n).padStart(2, "0");
}

/** Live countdown to end of day — drives the flash-sale urgency on /deals. */
export function Countdown({ className }: { className?: string }) {
  const [target] = useState(endOfToday);
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const remaining = now === null ? 0 : Math.max(0, target - now);
  const h = Math.floor(remaining / 3_600_000);
  const m = Math.floor((remaining % 3_600_000) / 60_000);
  const s = Math.floor((remaining % 60_000) / 1000);

  return (
    <div className={className}>
      <div className="flex items-center gap-1.5 font-mono">
        {[
          ["Hrs", h],
          ["Min", m],
          ["Sec", s],
        ].map(([label, val]) => (
          <div key={label} className="flex flex-col items-center">
            <span className="grid min-w-[2.75rem] place-items-center rounded-lg bg-foreground px-2 py-1.5 text-lg font-bold text-background tabular-nums">
              {now === null ? "--" : pad(val as number)}
            </span>
            <span className="mt-1 text-[10px] uppercase tracking-wide text-muted-foreground">{label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
