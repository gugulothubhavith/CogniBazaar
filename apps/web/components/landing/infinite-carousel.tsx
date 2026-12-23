"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

export interface InfiniteCarouselProps extends React.HTMLAttributes<HTMLDivElement> {
  /** Items to scroll endlessly. */
  items: React.ReactNode[];
  /** Scroll duration in seconds (lower = faster). */
  duration?: number;
  /** Reverse direction. */
  reverse?: boolean;
  /** Pause animation on hover. */
  pauseOnHover?: boolean;
  /** Apply edge fade mask. */
  fade?: boolean;
  /** Gap between items (CSS length). */
  gap?: string;
}

/**
 * Auto-scrolling, seamless logo/product carousel built on the shared
 * `animate-marquee` keyframes (duplicated track for an infinite loop).
 */
export function InfiniteCarousel({
  items,
  className,
  duration = 30,
  reverse = false,
  pauseOnHover = true,
  fade = true,
  gap = "2.5rem",
  ...props
}: InfiniteCarouselProps) {
  return (
    <div
      className={cn(
        "group flex w-full overflow-hidden",
        fade && "mask-fade-x",
        className,
      )}
      style={{ ["--gap" as string]: gap, ["--duration" as string]: `${duration}s` }}
      {...props}
    >
      {[0, 1].map((dup) => (
        <div
          key={dup}
          aria-hidden={dup === 1}
          className={cn(
            "flex shrink-0 items-center animate-marquee [gap:var(--gap)] pr-[var(--gap)]",
            reverse && "[animation-direction:reverse]",
            pauseOnHover && "group-hover:[animation-play-state:paused]",
          )}
        >
          {items.map((item, i) => (
            <div key={i} className="flex shrink-0 items-center justify-center">
              {item}
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
