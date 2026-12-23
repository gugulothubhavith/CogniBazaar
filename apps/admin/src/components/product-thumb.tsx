import { Package } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/cn";

/**
 * Lead product photo for an admin list row.
 *
 * Admin surfaces used to print the product's *emoji* wherever a thumbnail
 * belonged, so a page of products or complaints was a column of identical
 * glyphs with no way to tell one row from another at a glance. The API now
 * resolves a real photo for these rows; the emoji stays as the fallback tile
 * for products that genuinely have none, and a package glyph behind that.
 *
 * `onError` matters as much as the src: a broken or unauthorised URL would
 * otherwise leave an empty box rather than falling back.
 */
export function ProductThumb({
  src,
  alt,
  emoji,
  size = "size-10",
  emojiClass = "text-xl",
  className,
}: {
  src?: string | null;
  alt: string;
  emoji?: string | null;
  /** Tailwind size utility for the tile, e.g. "size-10". */
  size?: string;
  emojiClass?: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  const showImage = !!src && !failed;

  return (
    <div
      className={cn(
        "grid shrink-0 place-items-center overflow-hidden rounded-xl bg-secondary",
        size,
        className,
      )}
    >
      {showImage ? (
        <img
          src={src ?? ""}
          alt={alt}
          loading="lazy"
          className="size-full object-cover"
          onError={() => setFailed(true)}
        />
      ) : emoji ? (
        <span className={emojiClass}>{emoji}</span>
      ) : (
        <Package className="size-4 text-muted-foreground" />
      )}
    </div>
  );
}
