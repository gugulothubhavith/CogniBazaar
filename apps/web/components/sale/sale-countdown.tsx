"use client";

import { cn } from "@/lib/utils";
import { useEffect, useMemo, useState } from "react";

/** Live days:hrs:min:sec countdown to an ISO target — used on /sale/[slug]. */
export function SaleCountdown({ to, className }: { to: string; className?: string }) {
  const target = useMemo(() => new Date(to).getTime(), [to]);
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const remaining = now === null ? 0 : Math.max(0, target - now);
  const d = Math.floor(remaining / 86_400_000);
  const h = Math.floor((remaining % 86_400_000) / 3_600_000);
  const m = Math.floor((remaining % 3_600_000) / 60_000);
  const s = Math.floor((remaining % 60_000) / 1000);
  const pad = (v: number) => String(v).padStart(2, "0");

  const units: [string, number][] = [
    ["Days", d],
    ["Hrs", h],
    ["Min", m],
    ["Sec", s],
  ];

  return (
    <div className={cn("flex items-center gap-2.5 font-mono", className)}>
      {units.map(([label, val]) => (
        <div key={label} className="flex flex-col items-center">
          <span className="grid min-w-[3.25rem] place-items-center rounded-xl bg-white/95 px-2.5 py-2 text-2xl font-bold text-black tabular-nums shadow-lg">
            {now === null ? "--" : pad(val)}
          </span>
          <span className="mt-1.5 text-[11px] font-semibold uppercase tracking-wide text-white/85">
            {label}
          </span>
        </div>
      ))}
    </div>
  );
}
