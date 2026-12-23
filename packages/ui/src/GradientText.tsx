import type { ReactNode } from "react";
import { cn } from "./cn";

/** Auroral gradient text — CogniBazaar's signature kinetic headline treatment. */
export function GradientText({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn("bg-clip-text text-transparent", className)}
      style={{ backgroundImage: "linear-gradient(120deg,#a78bfa,#f0abfc 42%,#67e8f9)" }}
    >
      {children}
    </span>
  );
}
