"use client";

import { useInView } from "framer-motion";
import * as React from "react";
import { cn } from "@/lib/utils";

export interface NumberTickerProps extends Omit<React.HTMLAttributes<HTMLSpanElement>, "children"> {
  /** Target value to count up (or down) to. */
  value: number;
  /** Starting value. */
  from?: number;
  /** Duration in seconds. */
  duration?: number;
  /** Decimal places to render. */
  decimals?: number;
  /** Delay before starting (seconds). */
  delay?: number;
  /** Prefix string (e.g. "₹"). */
  prefix?: string;
  /** Suffix string (e.g. "+", "%"). */
  suffix?: string;
  /** Use locale grouping (e.g. 1,000). */
  groupized?: boolean;
}

/** SSR-safe animated count-up. Animates when scrolled into view via requestAnimationFrame. */
export function NumberTicker({
  value,
  from = 0,
  duration = 1.6,
  decimals = 0,
  delay = 0,
  prefix = "",
  suffix = "",
  groupized = true,
  className,
  ...props
}: NumberTickerProps) {
  const ref = React.useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: "-60px" });
  const [display, setDisplay] = React.useState(from);

  const format = React.useCallback(
    (n: number) => {
      const fixed = n.toFixed(decimals);
      const out = groupized ? Number(fixed).toLocaleString(undefined, { minimumFractionDigits: decimals, maximumFractionDigits: decimals }) : fixed;
      return `${prefix}${out}${suffix}`;
    },
    [decimals, groupized, prefix, suffix],
  );

  React.useEffect(() => {
    // Animate on every mount (no `inView` guard) so the counter always reaches
    // the target even when the element starts below the fold.
    let raf = 0;
    let start: number | null = null;
    const delayMs = delay * 1000;
    const durMs = Math.max(duration, 0.01) * 1000;

    const tick = (now: number) => {
      if (start === null) start = now;
      const elapsed = now - start - delayMs;
      if (elapsed < 0) {
        raf = requestAnimationFrame(tick);
        return;
      }
      const t = Math.min(elapsed / durMs, 1);
      // easeOutExpo
      const eased = t === 1 ? 1 : 1 - 2 ** (-10 * t);
      setDisplay(from + (value - from) * eased);
      if (t < 1) raf = requestAnimationFrame(tick);
      else setDisplay(value);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [inView, value, from, duration, delay]);

  return (
    <span ref={ref} className={cn("tabular-nums", className)} {...props}>
      {format(display)}
    </span>
  );
}
