"use client";

import { Filters } from "@/components/product/filters";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { FILTER_KEYS, type Facets } from "@/lib/data/catalog-query";
import { SlidersHorizontal } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useState } from "react";

/**
 * Filters on small screens.
 *
 * Previously the sidebar was simply `hidden lg:block`, which meant phone
 * shoppers — the majority — had no way to filter a category at all. Same
 * component, same URL state; only the container differs.
 */
export function FilterSheet({ facets, basePath }: { facets: Facets; basePath: string }) {
  const [open, setOpen] = useState(false);
  const sp = useSearchParams();
  const activeCount = FILTER_KEYS.filter((k) => sp.get(k)).length;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-2 rounded-xl border border-border bg-card/50 px-3 py-2 text-sm font-medium transition hover:border-primary/40 lg:hidden"
      >
        <SlidersHorizontal className="size-4" />
        Filters
        {activeCount > 0 ? (
          <span className="rounded-full bg-primary px-1.5 py-0.5 text-[10px] font-bold text-primary-foreground">
            {activeCount}
          </span>
        ) : null}
      </button>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="left" className="w-[88vw] max-w-sm overflow-y-auto">
          <SheetTitle>Filters</SheetTitle>
          <div className="mt-4 pb-8">
            {/* Closing on navigate means one tap applies and dismisses, rather
                than leaving the shopper to find the X over their own results. */}
            <Filters facets={facets} basePath={basePath} onNavigate={() => setOpen(false)} />
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}
