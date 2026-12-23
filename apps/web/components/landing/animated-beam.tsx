"use client";

import { motion } from "framer-motion";
import * as React from "react";
import { cn } from "@/lib/utils";

export interface AnimatedBeamProps extends React.SVGAttributes<SVGSVGElement> {
  /** Stroke width of the beam. */
  width?: number;
  /** Animation duration in seconds. */
  duration?: number;
  /** Curvature of the beam path. */
  curvature?: number;
  /** Gradient start color. */
  fromColor?: string;
  /** Gradient end color. */
  toColor?: string;
  /** Reverse the travel direction. */
  reverse?: boolean;
}

/** A decorative animated SVG gradient beam (horizontal, curved). Fills its container. */
export function AnimatedBeam({
  className,
  width = 2,
  duration = 3,
  curvature = 0,
  fromColor = "#a78bfa",
  toColor = "#06b6d4",
  reverse = false,
  ...props
}: AnimatedBeamProps) {
  const gradientId = React.useId();
  const path = `M 0,50 Q 50,${50 - curvature} 100,50`;

  return (
    <svg
      aria-hidden
      fill="none"
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      className={cn("pointer-events-none absolute inset-0 h-full w-full", className)}
      {...props}
    >
      <title>Animated beam</title>
      <path d={path} stroke="currentColor" strokeOpacity={0.12} strokeWidth={width} />
      <path
        d={path}
        stroke={`url(#${gradientId})`}
        strokeWidth={width}
        strokeLinecap="round"
      />
      <defs>
        <motion.linearGradient
          id={gradientId}
          gradientUnits="userSpaceOnUse"
          initial={{
            x1: reverse ? "100%" : "-20%",
            x2: reverse ? "120%" : "0%",
            y1: "0%",
            y2: "0%",
          }}
          animate={{
            x1: reverse ? ["100%", "-20%"] : ["-20%", "100%"],
            x2: reverse ? ["120%", "0%"] : ["0%", "120%"],
          }}
          transition={{ duration, repeat: Infinity, ease: "linear" }}
        >
          <stop stopColor={fromColor} stopOpacity={0} />
          <stop offset="0.5" stopColor={fromColor} />
          <stop offset="1" stopColor={toColor} stopOpacity={0} />
        </motion.linearGradient>
      </defs>
    </svg>
  );
}
