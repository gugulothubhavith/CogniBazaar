"use client";

import { Package, Send, ShieldAlert } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Select } from "@/components/ui/select";
import { ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { type ComplaintInput, submitComplaint } from "@/lib/data/use-complaints";

const CATEGORIES = ["product", "delivery", "payment", "service", "other"].map((c) => ({
  value: c,
  label: c[0]?.toUpperCase() + c.slice(1),
}));
const PRIORITIES = ["low", "medium", "high", "urgent"].map((p) => ({
  value: p,
  label: p[0]?.toUpperCase() + p.slice(1),
}));

/**
 * Customer complaint dialog. When a sellerId is provided the customer can choose
 * to address the complaint to the seller (target:"seller") or to admin support.
 */
export function ComplaintDialog({
  sellerId,
  sellerName,
  orderId,
  productId,
  productTitle,
  scope,
  trigger,
  defaultTarget = "seller",
}: {
  sellerId?: string;
  sellerName?: string;
  orderId?: string;
  /** Set on a product page so the complaint attaches to that item. */
  productId?: string;
  productTitle?: string;
  /**
   * What the complaint is about. Omitted, the API infers it from whatever is
   * attached, so existing call sites keep working unchanged.
   */
  scope?: "general" | "order" | "product" | "seller" | "platform";
  trigger?: React.ReactNode;
  defaultTarget?: "admin" | "seller";
}) {
  const { isAuthed } = useAuth();
  const [open, setOpen] = useState(false);
  const isPlatform = scope === "platform";
  const [target, setTarget] = useState<"admin" | "seller">(
    // A platform complaint can only be answered by us, so it never offers the
    // seller option — a merchant can neither fix nor close "checkout is broken".
    isPlatform || !sellerId ? "admin" : defaultTarget,
  );
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [category, setCategory] = useState(scope === "platform" ? "other" : "product");
  const [priority, setPriority] = useState("medium");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!isAuthed) {
      toast.error("Please sign in to raise a complaint");
      return;
    }
    if (subject.trim().length < 3 || message.trim().length < 5) {
      toast.error("Please add a subject and a bit more detail");
      return;
    }
    const payload: ComplaintInput = {
      subject: subject.trim(),
      message: message.trim(),
      category,
      priority,
      target,
      orderId,
      productId,
      scope,
      sellerId: target === "seller" ? sellerId : undefined,
    };
    setBusy(true);
    try {
      await submitComplaint(payload);
      toast.success(target === "seller" ? "Complaint sent to the seller" : "Complaint sent to support");
      setOpen(false);
      setSubject("");
      setMessage("");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Couldn't submit complaint");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      {trigger ? (
        // biome-ignore lint/a11y/useKeyWithClickEvents: wrapper forwards click to provided trigger
        <span onClick={() => setOpen(true)} className="contents">
          {trigger}
        </span>
      ) : (
        <Button variant="outline" size="sm" onClick={() => setOpen(true)}>
          <ShieldAlert /> Report an issue
        </Button>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {isPlatform
                ? "Report a problem with CogniBazaar"
                : productTitle
                  ? "Report a problem with this item"
                  : "Raise a complaint"}
            </DialogTitle>
            <DialogDescription>
              {isPlatform
                ? "Something wrong with the site itself — checkout, search, your account. This goes straight to our team."
                : sellerId
                  ? "Send this to the seller or to CogniBazaar support."
                  : "Send this to CogniBazaar support."}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3">
            {/* Shows what the complaint will be filed against, so nobody has to
                describe the item in prose for it to be findable later. */}
            {productTitle && (
              <p className="flex items-center gap-2 rounded-xl border border-border bg-card/40 px-3 py-2 text-sm">
                <Package className="size-4 shrink-0 text-primary" />
                <span className="min-w-0 flex-1 truncate">{productTitle}</span>
                <span className="shrink-0 text-xs text-muted-foreground">attached</span>
              </p>
            )}
            {orderId && !productTitle && (
              <p className="rounded-xl border border-border bg-card/40 px-3 py-2 text-xs text-muted-foreground">
                Filed against order <span className="font-mono">{orderId.slice(0, 12)}</span>
              </p>
            )}

            {sellerId && !isPlatform && (
              <div className="grid grid-cols-2 gap-2 rounded-xl border border-border bg-card/40 p-1">
                {(["seller", "admin"] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTarget(t)}
                    className={`rounded-lg py-2 text-sm font-semibold transition ${
                      target === t
                        ? "bg-primary text-primary-foreground shadow-glow"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {t === "seller" ? `Seller${sellerName ? ` · ${sellerName}` : ""}` : "Support"}
                  </button>
                ))}
              </div>
            )}

            <input
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Subject"
              className="h-11 w-full rounded-xl border border-input bg-secondary/40 px-3.5 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/25"
            />
            <div className="grid grid-cols-2 gap-2">
              <Select ariaLabel="Category" value={category} onChange={setCategory} options={CATEGORIES} />
              <Select ariaLabel="Priority" value={priority} onChange={setPriority} options={PRIORITIES} />
            </div>
            <textarea
              rows={4}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Describe the issue…"
              className="w-full rounded-xl border border-input bg-secondary/40 px-3.5 py-2.5 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/25"
            />
            <Button variant="aurora" className="w-full" disabled={busy} onClick={submit}>
              <Send /> {busy ? "Sending…" : "Submit complaint"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
