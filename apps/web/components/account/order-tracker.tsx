import { Check } from "lucide-react";
import { Fragment } from "react";
import { ORDER_STAGES, type OrderStatus } from "@/lib/data/account";
import { cn } from "@/lib/utils";

/**
 * Order progress stepper.
 *
 * Vertical on phones, horizontal from `sm` up.
 *
 * It used to be horizontal at every width, which did not fit: five stages at a
 * fixed `w-16` is 320px of unshrinkable content, and the order card it sits in is
 * roughly 300px wide at 375px *and* sets `overflow-hidden`. So the last stage —
 * "Delivered", the one people look for — was clipped off the right edge, the
 * `flex-1` connectors collapsed to nothing, and "Out for delivery" wrapped to
 * three lines in a 64px column.
 *
 * Going vertical rather than adding a horizontal scroll is deliberate: a stepper
 * you have to swipe hides exactly the information it exists to show.
 */
export function OrderTracker({ status }: { status: OrderStatus }) {
  const activeIdx = ORDER_STAGES.findIndex((s) => s.key === status);

  return (
    <ol className="flex flex-col sm:flex-row sm:items-start">
      {ORDER_STAGES.map((stage, i) => {
        const done = i <= activeIdx;
        const isLast = i === ORDER_STAGES.length - 1;
        return (
          <Fragment key={stage.key}>
            <li
              className={cn(
                "flex items-center gap-3",
                // Horizontal layout: fixed-width column with the label centred
                // under the dot. Vertical: dot and label side by side, so the
                // label has the full row width and never wraps to three lines.
                "sm:w-16 sm:shrink-0 sm:flex-col sm:gap-1.5",
              )}
              aria-current={i === activeIdx ? "step" : undefined}
            >
              <span
                className={cn(
                  "grid size-7 shrink-0 place-items-center rounded-full border-2 text-xs font-semibold transition",
                  done
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border text-muted-foreground",
                )}
              >
                {done ? <Check className="size-4" aria-hidden="true" /> : i + 1}
              </span>
              <span
                className={cn(
                  "text-sm font-medium leading-tight sm:text-center sm:text-[10px]",
                  done ? "text-foreground" : "text-muted-foreground",
                )}
              >
                {stage.label}
              </span>
            </li>
            {!isLast && (
              <div
                aria-hidden="true"
                className={cn(
                  // Vertical: a short rule indented to sit under the dot's centre
                  // (dot is 28px wide, so 13px of margin lands on 14px).
                  "ml-[13px] h-4 w-0.5 rounded-full",
                  // Horizontal: a flexible rule between the two dots, nudged down
                  // to line up with their centres.
                  "sm:ml-0 sm:mt-3.5 sm:h-0.5 sm:w-auto sm:flex-1",
                  i < activeIdx ? "bg-primary" : "bg-border",
                )}
              />
            )}
          </Fragment>
        );
      })}
    </ol>
  );
}
