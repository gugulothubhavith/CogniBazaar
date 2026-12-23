"use client";

import { motion, useScroll, useSpring } from "framer-motion";

/** Thin aurora progress bar fixed to the top of the viewport, tracking page scroll. */
export function ScrollProgress() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 180,
    damping: 30,
    restDelta: 0.001,
  });

  return (
    <motion.div
      aria-hidden
      style={{ scaleX }}
      className="fixed inset-x-0 top-0 z-[100] h-0.5 origin-left bg-aurora"
    />
  );
}
