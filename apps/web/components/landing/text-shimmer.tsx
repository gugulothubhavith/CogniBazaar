"use client";

import { motion } from "framer-motion";
import * as React from "react";
import { cn } from "@/lib/utils";

export interface TextShimmerProps extends React.HTMLAttributes<HTMLSpanElement> {
  children: string;
  /** Animation duration in seconds. */
  duration?: number;
  /** Spread of the shimmer band (in characters). */
  spread?: number;
}

/** Shimmering gradient text — a highlight sweeps across the characters. */
export function TextShimmer({
  children,
  className,
  duration = 2.4,
  spread = 2,
  ...props
}: TextShimmerProps) {
  const dynamicSpread = Math.max(children.length * spread, 1);

  return (
    <motion.span
      className={cn(
        "relative inline-block bg-clip-text text-transparent [--base:hsl(var(--muted-foreground))] [--shine:hsl(var(--foreground))]",
        className,
      )}
      style={{
        backgroundImage:
          "linear-gradient(90deg, var(--base) calc(50% - var(--spread)), var(--shine), var(--base) calc(50% + var(--spread)))",
        backgroundSize: "250% 100%",
        backgroundRepeat: "no-repeat",
        // @ts-expect-error custom property
        "--spread": `${dynamicSpread}px`,
      }}
      initial={{ backgroundPosition: "150% center" }}
      animate={{ backgroundPosition: "-50% center" }}
      transition={{ duration, repeat: Infinity, ease: "linear" }}
      {...(props as React.ComponentProps<typeof motion.span>)}
    >
      {children}
    </motion.span>
  );
}

const GLYPHS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789#$%&";

export interface TextScrambleProps extends Omit<React.HTMLAttributes<HTMLSpanElement>, "children"> {
  /** The final, resolved text. */
  children: string;
  /** Total scramble duration in seconds. */
  duration?: number;
  /** Start scrambling only when scrolled into view. */
  trigger?: "mount" | "view";
}

/** Decrypt/scramble text effect that resolves to the final string. SSR-safe. */
export function TextScramble({
  children,
  className,
  duration = 1.4,
  trigger = "view",
  ...props
}: TextScrambleProps) {
  const ref = React.useRef<HTMLSpanElement>(null);
  const [output, setOutput] = React.useState(children);
  const [started, setStarted] = React.useState(false);

  React.useEffect(() => {
    if (trigger === "mount") {
      setStarted(true);
      return;
    }
    const node = ref.current;
    if (!node) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setStarted(true);
          observer.disconnect();
        }
      },
      { rootMargin: "-60px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [trigger]);

  React.useEffect(() => {
    if (!started) return;
    const target = children;
    let raf = 0;
    let start: number | null = null;
    const durMs = Math.max(duration, 0.01) * 1000;

    const tick = (now: number) => {
      if (start === null) start = now;
      const t = Math.min((now - start) / durMs, 1);
      const revealCount = Math.floor(t * target.length);
      let next = "";
      for (let i = 0; i < target.length; i++) {
        if (i < revealCount || target[i] === " ") {
          next += target[i];
        } else {
          next += GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
        }
      }
      setOutput(next);
      if (t < 1) raf = requestAnimationFrame(tick);
      else setOutput(target);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [started, children, duration]);

  return (
    <span ref={ref} className={cn("font-mono tabular-nums", className)} {...props}>
      {output}
    </span>
  );
}
