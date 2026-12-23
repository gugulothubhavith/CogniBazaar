"use client";

import { useId, useState } from "react";
import { formatINR } from "@/lib/utils";

export function SalesChart({ data }: { data: { label: string; value: number }[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const gradientId = useId();
  const n = data.length;
  if (n < 2) return null;

  const vals = data.map((d) => d.value);
  const max = Math.max(...vals);
  const min = Math.min(...vals);
  const range = Math.max(1, max - min);
  const W = 680;
  const H = 240;
  const P = 30;
  const x = (i: number) => P + (i / (n - 1)) * (W - 2 * P);
  const y = (v: number) => H - P - ((v - min) / range) * (H - 2 * P);
  // Percentage position of point i in the padded SVG coordinate space —
  // HTML overlays (tooltip, axis labels) must use this, not i/(n-1) alone.
  const xPct = (i: number) => (x(i) / W) * 100;

  const line = data.map((d, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(1)},${y(d.value).toFixed(1)}`).join(" ");
  const area = `${line} L${x(n - 1).toFixed(1)},${H - P} L${x(0).toFixed(1)},${H - P} Z`;
  const active = hover ?? n - 1;
  const ap = data[active];

  return (
    <div className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Monthly revenue">
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="hsl(var(--primary))" stopOpacity="0.35" />
            <stop offset="100%" stopColor="hsl(var(--primary))" stopOpacity="0" />
          </linearGradient>
        </defs>
        {[0.25, 0.5, 0.75].map((g) => (
          <line key={g} x1={P} x2={W - P} y1={P + g * (H - 2 * P)} y2={P + g * (H - 2 * P)} stroke="hsl(var(--border))" strokeDasharray="4 6" />
        ))}
        <path d={area} fill={`url(#${gradientId})`} />
        <path d={line} fill="none" stroke="hsl(var(--primary))" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        {hover !== null && ap && (
          <>
            <line x1={x(active)} x2={x(active)} y1={P} y2={H - P} stroke="hsl(var(--primary))" strokeOpacity="0.4" />
            <circle cx={x(active)} cy={y(ap.value)} r="5" className="fill-primary" stroke="white" strokeWidth="2" />
          </>
        )}
        {data.map((d, i) => {
          const band = (W - 2 * P) / (n - 1);
          const left = i === 0 ? 0 : x(i) - band / 2;
          const right = i === n - 1 ? W : x(i) + band / 2;
          return (
            <rect
              key={d.label}
              x={left}
              y={0}
              width={right - left}
              height={H}
              fill="transparent"
              onMouseEnter={() => setHover(i)}
              onMouseLeave={() => setHover(null)}
            />
          );
        })}
      </svg>

      {hover !== null && ap && (
        <div
          className="pointer-events-none absolute -top-1 rounded-lg border border-border bg-popover px-2.5 py-1.5 text-center text-xs shadow-xl"
          style={{
            left: `${xPct(active)}%`,
            transform:
              active === 0
                ? "translateY(-100%)"
                : active === n - 1
                  ? "translate(-100%, -100%)"
                  : "translate(-50%, -100%)",
          }}
        >
          <p className="font-bold">{formatINR(ap.value)}</p>
          <p className="text-muted-foreground">{ap.label}</p>
        </div>
      )}

      <div className="relative mt-1 h-4 text-[11px] text-muted-foreground">
        {data.map((d, i) => (
          <span
            key={d.label}
            className="absolute"
            style={{
              left: `${xPct(i)}%`,
              transform: i === 0 ? undefined : i === n - 1 ? "translateX(-100%)" : "translateX(-50%)",
            }}
          >
            {d.label}
          </span>
        ))}
      </div>
    </div>
  );
}
