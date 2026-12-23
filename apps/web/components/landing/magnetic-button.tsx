"use client";

import { motion, useMotionValue, useSpring } from "framer-motion";
import * as React from "react";
import { cn } from "@/lib/utils";

export interface MagneticButtonProps
  extends Omit<React.ComponentProps<typeof motion.button>, "ref"> {
  /** How strongly the button is pulled toward the cursor (0-1). */
  strength?: number;
}

/** Button that magnetically pulls toward the cursor while hovered. */
export const MagneticButton = React.forwardRef<HTMLButtonElement, MagneticButtonProps>(
  ({ children, className, strength = 0.4, ...props }, forwardedRef) => {
    const innerRef = React.useRef<HTMLButtonElement>(null);
    React.useImperativeHandle(forwardedRef, () => innerRef.current as HTMLButtonElement);

    const x = useMotionValue(0);
    const y = useMotionValue(0);
    const springX = useSpring(x, { stiffness: 260, damping: 18, mass: 0.4 });
    const springY = useSpring(y, { stiffness: 260, damping: 18, mass: 0.4 });

    const onMouseMove = (e: React.MouseEvent<HTMLButtonElement>) => {
      const rect = innerRef.current?.getBoundingClientRect();
      if (!rect) return;
      const relX = e.clientX - (rect.left + rect.width / 2);
      const relY = e.clientY - (rect.top + rect.height / 2);
      x.set(relX * strength);
      y.set(relY * strength);
    };

    const reset = () => {
      x.set(0);
      y.set(0);
    };

    return (
      <motion.button
        ref={innerRef}
        type="button"
        onMouseMove={onMouseMove}
        onMouseLeave={reset}
        style={{ x: springX, y: springY }}
        className={cn(
          "inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground shadow-glow transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
          className,
        )}
        {...props}
      >
        {children}
      </motion.button>
    );
  },
);
MagneticButton.displayName = "MagneticButton";
