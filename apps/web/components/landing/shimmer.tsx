import * as React from "react";
import { cn } from "@/lib/utils";

export interface ShimmerProps extends React.HTMLAttributes<HTMLDivElement> {
  /** Render as rounded "lines" of text. */
  lines?: number;
}

/**
 * Skeleton shimmer wrapper. Without `lines`, it shimmers its own box; with
 * `lines`, it renders N stacked shimmering bars. Uses the shared `shine`
 * gradient + `animate-shimmer` keyframes.
 */
export function Shimmer({ className, lines, children, ...props }: ShimmerProps) {
  if (lines && lines > 0) {
    return (
      <div className={cn("flex flex-col gap-2.5", className)} {...props}>
        {Array.from({ length: lines }).map((_, i) => (
          <span
            key={i}
            className={cn(
              "relative block h-3.5 overflow-hidden rounded-md bg-muted/60",
              "before:absolute before:inset-0 before:bg-shine before:animate-shimmer",
              i === lines - 1 && "w-3/5",
            )}
          />
        ))}
      </div>
    );
  }

  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-lg bg-muted/60",
        "before:absolute before:inset-0 before:bg-shine before:animate-shimmer",
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}
