"use client";

import { useState } from "react";
import { ProductImage } from "@/components/product/product-image";
import { cn } from "@/lib/utils";

export function ProductGallery({
  images,
  emoji,
  gradient,
  title,
  overrideSrc,
}: {
  images: string[];
  emoji: string;
  gradient: string;
  title: string;
  /** When set (e.g. a selected colour's photo), shown as the hero image. */
  overrideSrc?: string;
}) {
  const gallery = images.length ? images : [undefined];
  const [active, setActive] = useState(0);
  const heroSrc = overrideSrc?.trim() ? overrideSrc : gallery[active];

  return (
    <div>
      <div className="group relative aspect-square overflow-hidden rounded-3xl border border-border bg-secondary/30">
        <ProductImage
          src={heroSrc}
          alt={title}
          emoji={emoji}
          gradient={gradient}
          emojiClass="text-[8rem]"
          sizes="(max-width: 1024px) 100vw, 50vw"
          priority
        />
      </div>
      {gallery.length > 1 && (
        <div className="mt-4 grid grid-cols-4 gap-3">
          {gallery.map((src, i) => (
            <button
              type="button"
              key={src ?? i}
              onClick={() => setActive(i)}
              aria-label={`View image ${i + 1}`}
              className={cn(
                "group relative aspect-square overflow-hidden rounded-xl border transition",
                i === active ? "border-primary ring-2 ring-primary/30" : "border-border hover:border-primary/60",
              )}
            >
              <ProductImage
                src={src}
                alt={`${title} thumbnail ${i + 1}`}
                emoji={emoji}
                gradient={gradient}
                emojiClass="text-3xl"
                sizes="120px"
              />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
