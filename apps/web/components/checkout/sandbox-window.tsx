"use client";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { ApiError } from "@/lib/api";
import {
  PaymentCancelled,
  type PaymentReceipt,
  type PendingPayment,
  type SandboxInstrument,
  type SandboxOutcome,
  settleSandboxPayment,
} from "@/lib/payments";
import { formatINR } from "@/lib/utils";
import {
  Banknote,
  CreditCard,
  Landmark,
  Loader2,
  Lock,
  Smartphone,
  TriangleAlert,
  Wallet,
} from "lucide-react";
import { useState } from "react";

/**
 * The sandbox payment window.
 *
 * Stands in for a hosted gateway page during local development. It is not a
 * "mark as paid" button: the chosen outcome goes to the server, which mints a
 * real HMAC signature, and the checkout page then verifies that signature
 * through the same endpoint a live payment uses.
 *
 * The failure and timeout outcomes exist because those paths are the ones that
 * actually break in production, and they are almost never exercised by hand
 * against a real gateway.
 */

const INSTRUMENTS: {
  id: SandboxInstrument;
  label: string;
  hint: string;
  icon: typeof CreditCard;
}[] = [
  { id: "upi", label: "UPI", hint: "Pay by UPI ID or QR", icon: Smartphone },
  { id: "card", label: "Card", hint: "Credit or debit card", icon: CreditCard },
  { id: "netbanking", label: "Net banking", hint: "All major banks", icon: Landmark },
  { id: "wallet", label: "Wallet", hint: "Prepaid balance", icon: Wallet },
];

const OUTCOMES: { id: SandboxOutcome; label: string; description: string }[] = [
  { id: "success", label: "Approve", description: "The bank authorises the payment." },
  { id: "failure", label: "Decline", description: "The bank refuses. Nothing is charged." },
  { id: "timeout", label: "Time out", description: "No answer before the window closes." },
];

export function SandboxWindow({
  payment,
  open,
  onPaid,
  onCancel,
}: {
  payment: PendingPayment | null;
  open: boolean;
  onPaid: (receipt: PaymentReceipt) => void;
  onCancel: (reason: Error) => void;
}) {
  const [instrument, setInstrument] = useState<SandboxInstrument>("upi");
  const [outcome, setOutcome] = useState<SandboxOutcome>("success");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!payment) return null;

  async function pay() {
    if (!payment) return;
    setBusy(true);
    setError(null);
    try {
      const receipt = await settleSandboxPayment(payment.gatewayOrderId, instrument, outcome);
      onPaid(receipt);
    } catch (err) {
      // A declined or timed-out payment is a 400 carrying the bank's reason —
      // show it in the window, exactly where a real gateway would.
      setError(
        err instanceof ApiError ? err.message : "The payment could not be completed. Try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next && !busy) onCancel(new PaymentCancelled());
      }}
    >
      <DialogContent className="max-w-md overflow-hidden p-0">
        {/* Gateway chrome — deliberately distinct from the storefront so nobody
            mistakes a simulated payment for a real one. */}
        <div className="flex items-center justify-between border-b border-border bg-secondary/60 px-5 py-3">
          <div className="flex items-center gap-2">
            <span className="grid size-8 place-items-center rounded-lg bg-amber-500/15 text-amber-500">
              <Banknote className="size-4" />
            </span>
            <div>
              <p className="text-sm font-semibold leading-tight">Sandbox payments</p>
              <p className="text-[11px] leading-tight text-muted-foreground">
                Simulated gateway — no money moves
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-600 dark:text-amber-400">
            Test mode
          </span>
        </div>

        <div className="px-5 py-4">
          <div className="flex items-baseline justify-between">
            <span className="text-sm text-muted-foreground">Amount payable</span>
            <span className="font-display text-2xl font-extrabold">
              {formatINR(payment.amount)}
            </span>
          </div>
          <p className="mt-1 font-mono text-[11px] text-muted-foreground">
            {payment.gatewayOrderId}
          </p>

          <fieldset className="mt-5">
            <legend className="text-xs font-semibold text-muted-foreground">Pay using</legend>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {INSTRUMENTS.map((opt) => {
                const Icon = opt.icon;
                const active = instrument === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setInstrument(opt.id)}
                    aria-pressed={active}
                    className={`flex items-start gap-2.5 rounded-xl border p-3 text-left transition ${
                      active
                        ? "border-primary bg-primary/5 ring-1 ring-primary/30"
                        : "border-border hover:border-primary/40"
                    }`}
                  >
                    <Icon
                      className={`mt-0.5 size-4 shrink-0 ${active ? "text-primary" : "text-muted-foreground"}`}
                    />
                    <span className="min-w-0">
                      <span className="block text-sm font-medium">{opt.label}</span>
                      <span className="block truncate text-[11px] text-muted-foreground">
                        {opt.hint}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </fieldset>

          <fieldset className="mt-4">
            <legend className="text-xs font-semibold text-muted-foreground">
              Simulate the bank's answer
            </legend>
            <div className="mt-2 flex gap-1 rounded-xl border border-border bg-secondary/40 p-1">
              {OUTCOMES.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setOutcome(opt.id)}
                  aria-pressed={outcome === opt.id}
                  className={`flex-1 rounded-lg px-2 py-1.5 text-xs font-medium transition ${
                    outcome === opt.id
                      ? "bg-card text-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <p className="mt-1.5 text-[11px] text-muted-foreground">
              {OUTCOMES.find((o) => o.id === outcome)?.description}
            </p>
          </fieldset>

          {error ? (
            <p className="mt-4 flex items-start gap-2 rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive">
              <TriangleAlert className="mt-0.5 size-3.5 shrink-0" />
              <span>{error}</span>
            </p>
          ) : null}

          <Button variant="aurora" size="lg" className="mt-5 w-full" disabled={busy} onClick={pay}>
            {busy ? <Loader2 className="size-4 animate-spin" /> : <Lock className="size-4" />}
            {busy ? "Contacting the bank…" : `Pay ${formatINR(payment.amount)}`}
          </Button>
          <button
            type="button"
            disabled={busy}
            onClick={() => onCancel(new PaymentCancelled())}
            className="mt-2 w-full text-center text-xs text-muted-foreground hover:text-foreground disabled:opacity-50"
          >
            Cancel and go back
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
