"use client";

import { motion, useReducedMotion } from "framer-motion";

/**
 * App Router template — re-mounts on every navigation, so it's the natural place
 * for an enter transition. Kept subtle and fast to avoid fighting content reveals.
 */
export default function Template({ children }: { children: React.ReactNode }) {
  const reduce = useReducedMotion();
  return (
    // Opacity-only enter: a vertical translate here would shift the whole page
    // on every navigation and compound with each section's own <Reveal> slide,
    // reading as a "jump/glitch" (e.g. clicking Sell). A pure fade is smooth.
    <motion.div
      initial={reduce ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.3, ease: "easeOut" }}
    >
      {children}
    </motion.div>
  );
}
