"use client";

import Image from "next/image";
import { useState } from "react";
import { cn } from "@/lib/utils";

type Props = {
  src?: string;
  alt: string;
  emoji: string;
  gradient: string;
  /** Tailwind text size for the emoji fallback, e.g. "text-6xl". */
  emojiClass?: string;
  className?: string;
  sizes?: string;
  priority?: boolean;
};

/**
 * A 1×1 neutral pixel, inlined as the blur placeholder.
 *
 * Product photos are remote, so Next cannot generate a blur hash at build time
 * and `placeholder="blur"` needs a `blurDataURL` supplied. Without one the tile
 * flashes from empty to image; with it the grid settles visually before the
 * bytes land. Kept generic rather than per-product so it costs no extra request
 * and no build step.
 */
const BLUR =
  "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI4IiBoZWlnaHQ9IjgiPjxyZWN0IHdpZHRoPSI4IiBoZWlnaHQ9IjgiIGZpbGw9IiM4ODgiIG9wYWNpdHk9IjAuMTUiLz48L3N2Zz4=";

/**
 * Renders a real product photo (next/image) and gracefully falls back to the
 * product's emoji + gradient if the URL is missing or fails to load. The parent
 * must be `relative` and define the aspect ratio.
 */
export function ProductImage({
  src,
  alt,
  emoji,
  gradient,
  emojiClass = "text-6xl",
  className,
  sizes = "(max-width: 768px) 50vw, 25vw",
  priority,
}: Props) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div className={cn("grid h-full w-full place-items-center", gradient, className)}>
        <span className={cn("transition-transform duration-300 group-hover:scale-110", emojiClass)}>
          {emoji}
        </span>
      </div>
    );
  }

  return (
    <Image
      src={src}
      alt={alt}
      fill
      sizes={sizes}
      priority={priority}
      placeholder="blur"
      blurDataURL={BLUR}
      // A broken or unauthorised URL falls back to the emoji tile rather than
      // leaving next/image's empty box behind.
      onError={() => setFailed(true)}
      className={cn(
        "object-cover transition-transform duration-500 group-hover:scale-105",
        className,
      )}
    />
  );
}
