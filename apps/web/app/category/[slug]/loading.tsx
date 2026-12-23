import { ProductGridSkeleton } from "@/components/product/product-card-skeleton";
import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div className="container py-8">
      <Skeleton className="mb-4 h-4 w-56" />
      <div className="mb-6 flex items-center gap-4">
        <Skeleton className="h-9 w-64" />
      </div>
      <div className="grid gap-8 lg:grid-cols-[260px_1fr]">
        <aside className="hidden flex-col gap-4 lg:flex">
          {Array.from({ length: 4 }).map((_, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: static placeholder list
            <Skeleton key={i} className="h-32 w-full rounded-xl" />
          ))}
        </aside>
        <div>
          <Skeleton className="mb-4 h-10 w-full rounded-lg" />
          <ProductGridSkeleton count={12} />
        </div>
      </div>
    </div>
  );
}
