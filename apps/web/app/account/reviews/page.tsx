"use client";

import { ProductImage } from "@/components/product/product-image";
import { Loader2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { StarRow } from "@/components/product/rating";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth";

type MyReview = {
  id: string;
  rating: number;
  title: string;
  body: string;
  status: string;
  createdAt: string;
  /** `image` is the lead photo the API resolves; emoji is the fallback tile. */
  product: { id: string; slug: string; title: string; emoji: string; image: string | null };
};

export default function MyReviewsPage() {
  const { isAuthed, ready } = useAuth();
  const [reviews, setReviews] = useState<MyReview[] | null>(null);

  useEffect(() => {
    if (!ready || !isAuthed) return;
    apiFetch<MyReview[]>("/api/catalog/reviews/mine")
      .then(setReviews)
      .catch(() => toast.error("Couldn't load your reviews"));
  }, [ready, isAuthed]);

  if (!ready || (isAuthed && reviews === null)) {
    return (
      <div className="grid min-h-[40vh] place-items-center">
        <Loader2 className="size-6 animate-spin text-muted-foreground" />
      </div>
    );
  }
  if (!isAuthed) {
    return <p className="text-muted-foreground">Sign in to see your reviews.</p>;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold">My Reviews</h1>
        <p className="mt-1 text-muted-foreground">Reviews you've written.</p>
      </div>

      {reviews && reviews.length === 0 ? (
        <div className="grid place-items-center rounded-2xl border border-dashed border-border py-20 text-muted-foreground">
          You haven't written any reviews yet.
        </div>
      ) : (
        <div className="space-y-4">
          {(reviews ?? []).map((r) => (
            <div key={r.id} className="rounded-2xl border border-border bg-card/40 p-5">
              <div className="flex items-start gap-4">
                <Link
                  href={`/product/${r.product.id}`}
                  className="relative size-14 shrink-0 overflow-hidden rounded-xl bg-secondary"
                >
                  <ProductImage
                    src={r.product.image ?? undefined}
                    alt={r.product.title}
                    emoji={r.product.emoji}
                    gradient="bg-secondary"
                    emojiClass="text-2xl"
                    sizes="56px"
                  />
                </Link>
                <div className="min-w-0 flex-1">
                  <Link
                    href={`/product/${r.product.id}`}
                    className="font-semibold hover:text-primary"
                  >
                    {r.product.title}
                  </Link>
                  <div className="mt-1">
                    <StarRow value={r.rating} size={14} />
                  </div>
                </div>
                {r.status !== "approved" && (
                  <span className="rounded-md bg-secondary px-2 py-0.5 text-xs font-medium text-muted-foreground">
                    {r.status === "pending" ? "In moderation" : "Rejected"}
                  </span>
                )}
              </div>
              <p className="mt-3 font-semibold">{r.title}</p>
              <p className="mt-1 text-sm text-muted-foreground">{r.body}</p>
              <p className="mt-2 text-xs text-muted-foreground">
                Reviewed on{" "}
                {new Date(r.createdAt).toLocaleDateString("en-IN", {
                  day: "numeric",
                  month: "short",
                  year: "numeric",
                })}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
