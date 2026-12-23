"use client";

import { ProductImage } from "@/components/product/product-image";
import { API } from "@/lib/api-base";
import { gradientFor } from "@/lib/categories";
import { useCart } from "@/lib/store/cart";
import { formatINR } from "@/lib/utils";
import { useQuery } from "@tanstack/react-query";
import { FolderHeart, PackageOpen, ShoppingCart } from "lucide-react";
import Link from "next/link";
import { use } from "react";
import { toast } from "sonner";

type ProductCard = {
  id: string;
  slug: string;
  title: string;
  brand: string;
  emoji: string;
  /** Lead photo resolved server-side; null when none could be derived. */
  image: string | null;
  categorySlug: string;
  price: number;
  mrp: number;
  rating: number;
};

type CollectionView = {
  collection: {
    id: string;
    name: string;
    slug: string;
    isPublic: boolean;
    createdAt: string;
    itemCount: number;
  };
  products: ProductCard[];
};

async function fetchView(slug: string): Promise<CollectionView | null> {
  const res = await fetch(`${API}/api/social/collections/${encodeURIComponent(slug)}/view`);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error("Failed to load collection");
  return (await res.json()) as CollectionView;
}

export default function CollectionViewPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = use(params);
  const add = useCart((s) => s.add);

  const { data, isLoading, isError } = useQuery({
    queryKey: ["collection-view", slug],
    queryFn: () => fetchView(slug),
  });

  if (isLoading) {
    return (
      <div className="container grid max-w-5xl place-items-center py-24 text-muted-foreground">
        Loading collection…
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="container max-w-2xl py-24">
        <div className="grid place-items-center rounded-2xl border border-dashed border-border bg-card/40 p-12 text-center">
          <PackageOpen className="size-9 text-muted-foreground" />
          <h1 className="mt-4 font-display text-2xl font-bold">Collection not found</h1>
          <p className="mx-auto mt-2 max-w-sm text-muted-foreground">
            This collection may be private or no longer exists.
          </p>
          <Link
            href="/"
            className="mt-6 inline-flex items-center gap-1.5 rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground transition hover:opacity-90"
          >
            Back to shopping
          </Link>
        </div>
      </div>
    );
  }

  const { collection, products } = data;

  return (
    <div className="relative">
      <section className="relative overflow-hidden border-b border-border">
        <div className="absolute inset-0 -z-10 bg-aurora opacity-[0.08]" />
        <div className="container max-w-5xl py-12 text-center">
          <span className="inline-grid size-12 place-items-center rounded-2xl bg-primary/10 text-primary">
            <FolderHeart className="size-6" />
          </span>
          <h1 className="mt-4 font-display text-4xl font-extrabold tracking-tight">
            {collection.name}
          </h1>
          <p className="mt-2 text-muted-foreground">
            A shared collection · {collection.itemCount}{" "}
            {collection.itemCount === 1 ? "product" : "products"}
          </p>
        </div>
      </section>

      <section className="container max-w-5xl py-10">
        {products.length === 0 ? (
          <div className="grid place-items-center rounded-2xl border border-dashed border-border py-16 text-center text-muted-foreground">
            <PackageOpen className="mb-2 size-7" />
            This collection is empty.
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {products.map((p) => (
              <div
                key={p.id}
                className="group flex flex-col overflow-hidden rounded-2xl border border-border bg-card/40 transition-all hover:-translate-y-1 hover:border-primary/40"
              >
                <Link
                  href={`/product/${p.slug}`}
                  className="relative aspect-square overflow-hidden bg-secondary/30"
                >
                  <ProductImage
                    src={p.image ?? undefined}
                    alt={p.title}
                    emoji={p.emoji}
                    gradient={gradientFor(p.categorySlug)}
                    emojiClass="text-5xl"
                    sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
                  />
                </Link>
                <div className="flex flex-1 flex-col p-4">
                  <span className="text-xs font-medium text-muted-foreground">{p.brand}</span>
                  <Link href={`/product/${p.slug}`}>
                    <h3 className="line-clamp-2 text-sm font-semibold leading-snug hover:text-primary">
                      {p.title}
                    </h3>
                  </Link>
                  <div className="mt-2 flex items-end gap-2">
                    <span className="font-display text-lg font-bold">{formatINR(p.price)}</span>
                    {p.mrp > p.price && (
                      <span className="text-sm text-muted-foreground line-through">
                        {formatINR(p.mrp)}
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      add(
                        {
                          id: p.id,
                          productId: p.id,
                          title: p.title,
                          price: p.price,
                          mrp: p.mrp,
                          image: p.image ?? undefined,
                          emoji: p.emoji,
                          gradient: gradientFor(p.categorySlug),
                        },
                        1,
                      );
                      toast.success("Added to cart", { description: p.title });
                    }}
                    className="mt-3 inline-flex items-center justify-center gap-1.5 rounded-xl border border-border bg-secondary/60 px-3 py-2.5 text-sm font-semibold transition hover:border-primary/50 hover:text-primary"
                  >
                    <ShoppingCart className="size-4" /> Add to cart
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
