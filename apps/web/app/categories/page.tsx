import type { Metadata } from "next";
import Link from "next/link";
import { CATEGORIES } from "@/lib/categories";
import { getProductsByCategory } from "@/lib/data/catalog";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "All categories" };

export default function CategoriesPage() {
  return (
    <div className="container py-10">
      <h1 className="font-display text-3xl font-bold sm:text-4xl">All categories</h1>
      <p className="mt-2 text-muted-foreground">Explore everything CogniBazaar has to offer.</p>

      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {CATEGORIES.map((c) => {
          const count = getProductsByCategory(c.slug).length;
          return (
            <Link
              key={c.slug}
              href={`/category/${c.slug}`}
              className="group flex items-center gap-4 rounded-2xl border border-border bg-card/40 p-5 transition-all hover:-translate-y-1 hover:border-primary/40 hover:shadow-glow"
            >
              <span
                className={cn(
                  "grid size-16 shrink-0 place-items-center overflow-hidden rounded-2xl text-4xl transition-transform group-hover:scale-110",
                  c.gradient,
                )}
              >
                {c.imageUrl ? (
                  // biome-ignore lint/a11y/useAltText: decorative category thumbnail
                  <img src={c.imageUrl} alt="" loading="lazy" className="size-full object-cover" />
                ) : (
                  c.emoji
                )}
              </span>
              <div className="min-w-0">
                <h2 className="font-display text-lg font-bold">{c.name}</h2>
                <p className="truncate text-sm text-muted-foreground">
                  {c.subcategories.slice(0, 3).join(" · ")}
                </p>
                <p className="mt-1 text-xs font-medium text-primary">{count} products</p>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
