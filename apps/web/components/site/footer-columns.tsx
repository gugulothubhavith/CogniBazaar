"use client";

import { BugReporter } from "@/components/site/bug-reporter";
import { cn } from "@/lib/utils";
import { ChevronDown } from "lucide-react";
import Link from "next/link";
import { useId, useState } from "react";

export type FooterColumn = { title: string; links: [string, string][] };

/**
 * Footer link groups: accordions on phones, plain columns from `lg` up.
 *
 * Stacked flat, the five groups became one 23-link scroll at the bottom of
 * every page — the visitor has to swipe past the whole site map to reach the
 * copyright. Collapsing them puts the five headings on one screen and opens
 * only what is asked for.
 *
 * On desktop there is room for the columns, so the toggles become inert
 * (`pointer-events-none`) and every list is forced visible.
 */
export function FooterColumns({ columns }: { columns: FooterColumn[] }) {
  const [open, setOpen] = useState<string | null>(null);
  const baseId = useId();

  return (
    <>
      {columns.map((col) => {
        const isOpen = open === col.title;
        const panelId = `${baseId}-${col.title.toLowerCase()}`;
        return (
          <div key={col.title} className="border-b border-border lg:border-0">
            <button
              type="button"
              onClick={() => setOpen(isOpen ? null : col.title)}
              aria-expanded={isOpen}
              aria-controls={panelId}
              className="flex w-full items-center justify-between py-3.5 text-left text-sm font-semibold lg:pointer-events-none lg:mb-3 lg:py-0"
            >
              {col.title}
              <ChevronDown
                className={cn(
                  "size-4 text-muted-foreground transition-transform lg:hidden",
                  isOpen && "rotate-180",
                )}
                aria-hidden
              />
            </button>
            <ul
              id={panelId}
              className={cn(
                "space-y-2 pb-4 text-sm text-muted-foreground lg:!block lg:pb-0",
                isOpen ? "block" : "hidden",
              )}
            >
              {col.links.map(([label, href]) => (
                <li key={href}>
                  <Link href={href} className="hover:text-foreground">
                    {label}
                  </Link>
                </li>
              ))}
              {/* The bug reporter lives here rather than floating over every
                  page. Help is where someone goes when something is wrong, and
                  a permanent button in the corner was competing with the AI
                  assistant and the mobile action bar for the same thumb space. */}
              {col.title === "Help" && (
                <li>
                  <BugReporter />
                </li>
              )}
            </ul>
          </div>
        );
      })}
    </>
  );
}
