import * as React from "react";
import { cn } from "@/lib/utils";

export type SkeletonProps = React.HTMLAttributes<HTMLDivElement>;

/** Shimmer placeholder block. Uses the `shine` gradient + `animate-shimmer` keyframes. */
export function Skeleton({ className, ...props }: SkeletonProps) {
  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-lg bg-muted/60",
        "before:absolute before:inset-0 before:bg-shine before:animate-shimmer",
        className,
      )}
      {...props}
    />
  );
}
