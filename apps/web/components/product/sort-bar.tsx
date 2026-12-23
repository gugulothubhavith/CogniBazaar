"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Select } from "@/components/ui/select";

const SORTS = [
  { value: "relevance", label: "Relevance" },
  { value: "price-asc", label: "Price: Low → High" },
  { value: "price-desc", label: "Price: High → Low" },
  { value: "rating", label: "Rating" },
  { value: "discount", label: "Discount" },
  { value: "newest", label: "Newest" },
];

export function SortBar({ basePath, total }: { basePath: string; total: number }) {
  const router = useRouter();
  const sp = useSearchParams();
  const current = sp.get("sort") ?? "relevance";

  const onChange = (v: string) => {
    const next = new URLSearchParams(sp.toString());
    if (v && v !== "relevance") next.set("sort", v);
    else next.delete("sort");
    const qs = next.toString();
    router.push(qs ? `${basePath}?${qs}` : basePath, { scroll: false });
  };

  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card/40 px-4 py-2.5">
      <p className="text-sm text-muted-foreground">
        <span className="font-semibold text-foreground">{total}</span> results
      </p>
      <div className="flex items-center gap-2 text-sm">
        <span className="text-muted-foreground">Sort by</span>
        <Select
          ariaLabel="Sort by"
          value={current}
          onChange={onChange}
          options={SORTS}
          className="w-48"
        />
      </div>
    </div>
  );
}
