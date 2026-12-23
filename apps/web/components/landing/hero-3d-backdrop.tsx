"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";

/**
 * The WebGL hero scene, mounted only when it is genuinely a good idea.
 *
 * `Hero3D` pulls in three.js and drei — a few hundred kilobytes that must never
 * touch the first paint of the landing page. It is loaded through a dynamic
 * import with `ssr: false`, and only after four gates pass:
 *
 *   1. The viewport is desktop-sized. Phones pay the worst battery and bandwidth
 *      cost for an effect they can barely see.
 *   2. The device actually has WebGL. Without this check the canvas mounts and
 *      fails, leaving a blank hole where the backdrop should be.
 *   3. The visitor has not asked for reduced motion. A continuously animating
 *      backdrop is exactly what that setting exists to stop.
 *   4. The hero is on screen. Scrolled past, the render loop keeps burning GPU
 *      on something nobody is looking at.
 *
 * Failing any gate is silent: the aurora gradient behind it is the design, and
 * the 3D layer is enhancement on top.
 */

const Hero3D = dynamic(() => import("./hero-3d").then((m) => m.Hero3D), {
  ssr: false,
  loading: () => null,
});

/** Does this device have a usable WebGL context? */
function hasWebGL(): boolean {
  try {
    const canvas = document.createElement("canvas");
    return Boolean(
      canvas.getContext("webgl2") ??
        canvas.getContext("webgl") ??
        canvas.getContext("experimental-webgl"),
    );
  } catch {
    return false;
  }
}

const DESKTOP = "(min-width: 1024px)";
const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

export function Hero3DBackdrop() {
  const hostRef = useRef<HTMLDivElement>(null);
  const [allowed, setAllowed] = useState(false);
  const [visible, setVisible] = useState(false);

  // Gates 1–3. Re-evaluated live, so resizing a window or flipping the OS
  // motion setting takes effect without a reload.
  useEffect(() => {
    const desktop = window.matchMedia(DESKTOP);
    const reduced = window.matchMedia(REDUCED_MOTION);
    const webgl = hasWebGL();

    const evaluate = () => setAllowed(desktop.matches && !reduced.matches && webgl);
    evaluate();
    desktop.addEventListener("change", evaluate);
    reduced.addEventListener("change", evaluate);
    return () => {
      desktop.removeEventListener("change", evaluate);
      reduced.removeEventListener("change", evaluate);
    };
  }, []);

  // Gate 4.
  useEffect(() => {
    const host = hostRef.current;
    if (!host || !allowed) return;
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), {
      rootMargin: "120px",
    });
    observer.observe(host);
    return () => observer.disconnect();
  }, [allowed]);

  return (
    <div
      ref={hostRef}
      aria-hidden
      className="pointer-events-none absolute inset-y-0 right-0 -z-10 hidden w-1/2 opacity-60 lg:block"
    >
      {allowed && visible ? <Hero3D /> : null}
    </div>
  );
}
