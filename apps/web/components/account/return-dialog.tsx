"use client";

import { PackageCheck, RefreshCw, Loader2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ApiError } from "@/lib/api";
import {
  type EligibleItem,
  RETURN_REASONS,
  type ReturnReason,
  type ReturnType,
  requestReturn,
} from "@/lib/data/use-returns";
import { cn } from "@/lib/utils";

/**
 * Raise a return or a replacement for one delivered item.
 *
 * The eligibility shown here is the server's answer, not a second opinion
 * computed in the browser — see lib/data/use-returns.ts. When something is not
 * eligible the dialog says *why* rather than hiding the option: "the window
 * closed on 12 August" is actionable, a missing button is just confusing.
 */
export function ReturnDialog({
  item,
  onDone,
  trigger,
}: {
  item: EligibleItem;
  onDone?: () => void;
  trigger?: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [type, setType] = useState<ReturnType>("return");
  const [reason, setReason] = useState<ReturnReason>("damaged");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  const eligibility = type === "return" ? item.returnEligibility : item.replacementEligibility;
  // Either path being open is enough to offer the dialog; the picker below
  // explains whichever one is not.
  const anyAvailable = item.returnEligibility.eligible || item.replacementEligibility.eligible;

  async function submit() {
    if (!eligibility.eligible) return;
    setBusy(true);
    try {
      await requestReturn({ orderItemId: item.orderItemId, type, reason, note: note.trim() || undefined });
      toast.success(
        type === "return" ? "Return requested" : "Replacement requested",
        { description: "You can follow it under Returns in your account." },
      );
      setOpen(false);
      setNote("");
      onDone?.();
    } catch (err) {
      // The server re-checks eligibility on submit, so this is where a window
      // that closed while the page was open surfaces.
      toast.error(err instanceof ApiError ? err.message : "Could not submit the request");
    } finally {
      setBusy(false);
    }
  }

  if (item.existingRequest) {
    return (
      <span className="text-xs text-muted-foreground">
        {item.existingRequest.type === "replacement" ? "Replacement" : "Return"} ·{" "}
        {item.existingRequest.status.replace(/_/g, " ")}
      </span>
    );
  }

  if (!anyAvailable) return null;

  return (
    <>
      {trigger ? (
        // biome-ignore lint/a11y/useKeyWithClickEvents: forwards to the provided trigger
        <span onClick={() => setOpen(true)} className="contents">
          {trigger}
        </span>
      ) : (
        <Button variant="secondary" size="sm" onClick={() => setOpen(true)}>
          <PackageCheck className="size-4" /> Return or replace
        </Button>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Return or replace</DialogTitle>
            <DialogDescription className="truncate">{item.title}</DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-2 rounded-xl border border-border bg-card/40 p-1">
              {(["return", "replacement"] as const).map((option) => {
                const optionEligibility =
                  option === "return" ? item.returnEligibility : item.replacementEligibility;
                return (
                  <button
                    key={option}
                    type="button"
                    // Disabled rather than hidden, so the reason below explains it.
                    disabled={!optionEligibility.eligible}
                    onClick={() => setType(option)}
                    className={cn(
                      "rounded-lg py-2 text-sm font-semibold capitalize transition",
                      type === option
                        ? "bg-primary text-primary-foreground"
                        : "text-muted-foreground hover:text-foreground",
                      !optionEligibility.eligible && "cursor-not-allowed opacity-40",
                    )}
                  >
                    {option === "return" ? "Refund" : "Replace"}
                  </button>
                );
              })}
            </div>

            {eligibility.eligible ? (
              <p className="text-xs text-muted-foreground">
                Open until{" "}
                <span className="font-medium text-foreground">
                  {new Date(eligibility.windowEndsAt).toLocaleDateString("en-IN", {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  })}
                </span>
                .
              </p>
            ) : (
              <p className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
                {eligibility.reason}
              </p>
            )}

            <div>
              <span className="mb-1.5 block text-sm font-medium">Reason</span>
              <Select
                ariaLabel="Reason"
                value={reason}
                onChange={(value) => setReason(value as ReturnReason)}
                options={RETURN_REASONS.map((r) => ({ value: r.value, label: r.label }))}
              />
              {/* Said plainly: a damaged or faulty item is accepted even outside
                  the window, and people should not have to discover that. */}
              <p className="mt-1.5 text-xs text-muted-foreground">
                Damaged, faulty, wrong or incomplete items are accepted even after the window closes.
              </p>
            </div>

            <div>
              <label htmlFor="return-note" className="mb-1.5 block text-sm font-medium">
                Anything else? <span className="text-muted-foreground">(optional)</span>
              </label>
              <textarea
                id="return-note"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                rows={3}
                maxLength={2000}
                placeholder="What went wrong?"
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
              />
            </div>

            <Button onClick={submit} disabled={busy || !eligibility.eligible} className="w-full">
              {busy ? <Loader2 className="size-4 animate-spin" /> : <RefreshCw className="size-4" />}
              {type === "return" ? "Request refund" : "Request replacement"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
