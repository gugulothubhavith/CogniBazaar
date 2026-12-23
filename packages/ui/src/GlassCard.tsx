import type { HTMLAttributes } from "react";
import { cn } from "./cn";

/** Glassmorphic surface used for bento tiles, panels and overlays. */
export function GlassCard({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "rounded-2xl border border-white/10 bg-white/5 backdrop-blur-xl shadow-[0_8px_40px_-8px_rgba(124,58,237,0.45)]",
        className,
      )}
      {...props}
    />
  );
}
