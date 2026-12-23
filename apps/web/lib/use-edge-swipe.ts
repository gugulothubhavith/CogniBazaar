"use client";

import { useEffect } from "react";

/**
 * Open something by dragging in from the screen edge — the gesture every phone
 * user already knows from their native apps.
 *
 * Deliberately conservative about what counts, because the cost of a false
 * positive is a drawer flying open while someone is trying to scroll:
 *
 *  - the touch must **start** inside a narrow strip at the very edge, so a swipe
 *    that begins over content never triggers it;
 *  - the movement must be predominantly horizontal, so vertical scrolling and
 *    diagonal flicks are ignored;
 *  - multi-touch is ignored, since that is a pinch, not a drag.
 *
 * Bound only while `enabled` is true, so it costs nothing on desktop.
 */
export function useEdgeSwipe(
  onOpen: () => void,
  { enabled = true, edgeWidth = 28, threshold = 55 } = {},
) {
  useEffect(() => {
    if (!enabled || typeof window === "undefined") return;

    let startX = 0;
    let startY = 0;
    let tracking = false;

    const onStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) return;
      const t = e.touches[0];
      tracking = t.clientX <= edgeWidth;
      startX = t.clientX;
      startY = t.clientY;
    };

    const onMove = (e: TouchEvent) => {
      if (!tracking || e.touches.length !== 1) return;
      const t = e.touches[0];
      const dx = t.clientX - startX;
      const dy = Math.abs(t.clientY - startY);
      // Horizontal intent only: a mostly-vertical drag is a scroll.
      if (dx > threshold && dx > dy * 1.5) {
        tracking = false;
        onOpen();
      } else if (dy > threshold) {
        tracking = false;
      }
    };

    const stop = () => {
      tracking = false;
    };

    // Passive: this listener never calls preventDefault, and marking it so keeps
    // scrolling on the main thread's fast path.
    const opts = { passive: true } as const;
    window.addEventListener("touchstart", onStart, opts);
    window.addEventListener("touchmove", onMove, opts);
    window.addEventListener("touchend", stop, opts);
    window.addEventListener("touchcancel", stop, opts);
    return () => {
      window.removeEventListener("touchstart", onStart);
      window.removeEventListener("touchmove", onMove);
      window.removeEventListener("touchend", stop);
      window.removeEventListener("touchcancel", stop);
    };
  }, [enabled, onOpen, edgeWidth, threshold]);
}
