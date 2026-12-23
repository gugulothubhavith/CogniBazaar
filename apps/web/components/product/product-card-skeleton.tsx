import { Skeleton } from "@/components/ui/skeleton";

/** Loading placeholder matching the shape of <ProductCard />. */
export function ProductCardSkeleton() {
  return (
    <div className="flex flex-col overflow-hidden rounded-2xl border border-border bg-card/40">
      <Skeleton className="aspect-square rounded-none" />
      <div className="flex flex-1 flex-col gap-3 p-4">
        <Skeleton className="h-3 w-16" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-2/3" />
        <Skeleton className="h-3 w-24" />
        <Skeleton className="mt-1 h-6 w-28" />
        <Skeleton className="mt-auto h-9 w-full rounded-md" />
      </div>
    </div>
  );
}

/** A responsive grid of card skeletons. */
export function ProductGridSkeleton({
  count = 8,
  className = "grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4",
}: {
  count?: number;
  className?: string;
}) {
  return (
    <div className={className}>
      {Array.from({ length: count }).map((_, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: static placeholder list
        <ProductCardSkeleton key={i} />
      ))}
    </div>
  );
}
