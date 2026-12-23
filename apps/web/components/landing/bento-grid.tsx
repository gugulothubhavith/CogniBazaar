import { cn } from "@/lib/utils";
import type * as React from "react";

export type BentoGridProps = React.HTMLAttributes<HTMLDivElement>;

/** Responsive bento layout grid. Compose with <BentoItem> children. */
export function BentoGrid({ className, ...props }: BentoGridProps) {
  return (
    <div
      className={cn(
        "grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 auto-rows-[14rem]",
        className,
      )}
      {...props}
    />
  );
}

export interface BentoItemProps extends Omit<React.HTMLAttributes<HTMLDivElement>, "title"> {
  /** Number of columns to span (1-3 typical). */
  colSpan?: 1 | 2 | 3;
  /** Number of rows to span. */
  rowSpan?: 1 | 2;
  title?: React.ReactNode;
  description?: React.ReactNode;
  icon?: React.ReactNode;
  /** Decorative top/background layer. */
  header?: React.ReactNode;
}

const colSpanClass: Record<NonNullable<BentoItemProps["colSpan"]>, string> = {
  1: "lg:col-span-1",
  2: "lg:col-span-2",
  3: "lg:col-span-3",
};

const rowSpanClass: Record<NonNullable<BentoItemProps["rowSpan"]>, string> = {
  1: "row-span-1",
  2: "row-span-2",
};

export function BentoItem({
  className,
  colSpan = 1,
  rowSpan = 1,
  title,
  description,
  icon,
  header,
  children,
  ...props
}: BentoItemProps) {
  return (
    <div
      className={cn(
        "group relative flex flex-col justify-between overflow-hidden rounded-xl glass p-6 transition-all hover:shadow-glow",
        colSpanClass[colSpan],
        rowSpanClass[rowSpan],
        className,
      )}
      {...props}
    >
      {header ? <div className="pointer-events-none absolute inset-0">{header}</div> : null}
      <div className="relative z-10 flex flex-1 flex-col">
        {icon ? (
          <div className="mb-3 inline-flex size-10 items-center justify-center rounded-lg bg-primary/15 text-primary [&_svg]:size-5">
            {icon}
          </div>
        ) : null}
        {children}
        <div className="mt-auto">
          {title ? (
            <h3 className="font-display text-lg font-semibold tracking-tight">{title}</h3>
          ) : null}
          {description ? <p className="mt-1 text-sm text-muted-foreground">{description}</p> : null}
        </div>
      </div>
    </div>
  );
}
