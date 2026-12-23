"use client";

import { type CSSProperties, useId } from "react";

const AURORA_FROM = "#7C3AED";
const AURORA_VIA = "#DB2777";
const AURORA_TO = "#06B6D4";

export type LogoProps = {
  className?: string;
  /** Pixel height of the mark (width scales with it). */
  size?: number;
  /** Render the "CogniBazaar" wordmark next to the mark. */
  showWordmark?: boolean;
  style?: CSSProperties;
  title?: string;
};

/**
 * The CogniBazaar glyph: an auroral tile holding a "C" cradling a smart node.
 *
 * The gradient id is per-instance rather than a constant, and that is load
 * bearing. SVG ids are document-global and `url(#id)` resolves to the *first*
 * match in document order — so with a fixed id, a page carrying several logos
 * (header, footer, drawer) had every mark pointing at the first definition. The
 * moment one of those lived inside a `display:none` subtree, the paint server
 * stopped resolving and the visible marks rendered as flat black tiles.
 *
 * `useId` is stable across server and client render, so this survives
 * hydration; it is also why this file is a client component.
 */
export function LogoMark({ size = 36, className, style, title = "CogniBazaar" }: LogoProps) {
  const gid = `cb-aurora-${useId()}`;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      role="img"
      aria-label={title}
      className={className}
      style={style}
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <linearGradient id={gid} x1="6" y1="4" x2="58" y2="60" gradientUnits="userSpaceOnUse">
          <stop stopColor={AURORA_FROM} />
          <stop offset="0.45" stopColor={AURORA_VIA} />
          <stop offset="1" stopColor={AURORA_TO} />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="60" height="60" rx="16" fill={`url(#${gid})`} />
      <path
        d="M41 21A15 15 0 1 0 41 43"
        stroke="#ffffff"
        strokeWidth="5.5"
        strokeLinecap="round"
        fill="none"
      />
      <circle cx="44" cy="32" r="5.25" fill="#ffffff" />
      <circle cx="44" cy="32" r="2.3" fill={AURORA_VIA} />
    </svg>
  );
}

/** Full lockup: glyph + "CogniBazaar" wordmark. "Cogni" uses currentColor; "Bazaar" is auroral. */
export function Logo({
  size = 36,
  showWordmark = true,
  className,
  style,
  title = "CogniBazaar",
}: LogoProps) {
  if (!showWordmark) {
    return <LogoMark size={size} className={className} style={style} title={title} />;
  }
  return (
    <span
      className={className}
      style={{ display: "inline-flex", alignItems: "center", gap: "0.6rem", ...style }}
    >
      <LogoMark size={size} title={title} />
      <span
        style={{
          fontWeight: 800,
          fontSize: size * 0.62,
          letterSpacing: "-0.02em",
          lineHeight: 1,
          fontFamily: "var(--font-display, var(--font-sans, system-ui))",
          whiteSpace: "nowrap",
        }}
      >
        <span style={{ color: "currentColor" }}>Cogni</span>
        <span
          style={{
            backgroundImage: `linear-gradient(90deg, ${AURORA_FROM}, ${AURORA_TO})`,
            WebkitBackgroundClip: "text",
            backgroundClip: "text",
            color: "transparent",
          }}
        >
          Bazaar
        </span>
      </span>
    </span>
  );
}

export default Logo;
