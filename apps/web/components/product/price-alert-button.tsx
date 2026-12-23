"use client";

import { Bell, BellRing, X } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import type { Product } from "@/lib/data/catalog";
import { syncAlertToApi, useAlerts } from "@/lib/store/alerts";
import { formatINR } from "@/lib/utils";

const CHANNELS = ["in_app", "email", "sms", "whatsapp"];

/**
 * Lets any shopper set a price-drop alert on a product. Persists to localStorage
 * (works on the mock-auth storefront) and best-effort syncs to /api/alerts.
 * When the price hits the target the API fires in-app + email + SMS notifications.
 */
export function PriceAlertButton({ product }: { product: Product }) {
  const setAlert = useAlerts((s) => s.setAlert);
  const removeAlert = useAlerts((s) => s.removeAlert);
  const existing = useAlerts((s) => s.alerts[product.id]);

  const [mounted, setMounted] = useState(false);
  const [open, setOpen] = useState(false);
  const [target, setTarget] = useState<number>(product.price);
  useEffect(() => setMounted(true), []);

  const save = () => {
    const t = Math.max(1, Math.round(target));
    setAlert({
      productId: product.id,
      title: product.title,
      target: t,
      channels: CHANNELS,
      createdAt: new Date().toISOString(),
    });
    syncAlertToApi(product.id, t, CHANNELS);
    setOpen(false);
    toast.success("Price alert set", {
      description: `We'll notify you via in-app, email, SMS & WhatsApp when ${product.title} drops to ${formatINR(t)}.`,
    });
  };

  if (mounted && existing) {
    return (
      <div className="flex items-center justify-between rounded-xl border border-primary/30 bg-primary/5 px-4 py-3">
        <span className="flex items-center gap-2 text-sm">
          <BellRing className="size-4 text-primary" />
          Alert set at <strong>{formatINR(existing.target)}</strong>
        </span>
        <button
          type="button"
          onClick={() => {
            removeAlert(product.id);
            toast("Price alert removed");
          }}
          className="grid size-7 place-items-center rounded-lg text-muted-foreground hover:bg-secondary hover:text-destructive"
          aria-label="Remove alert"
        >
          <X className="size-4" />
        </button>
      </div>
    );
  }

  if (!open) {
    return (
      <Button variant="glass" className="w-full" onClick={() => setOpen(true)}>
        <Bell /> Set price alert
      </Button>
    );
  }

  return (
    <div className="space-y-3 rounded-xl border border-border bg-card/50 p-4">
      <div className="flex items-center justify-between">
        <p className="text-sm font-semibold">Notify me when the price drops</p>
        <button
          type="button"
          onClick={() => setOpen(false)}
          aria-label="Close"
          className="grid size-7 place-items-center rounded-lg text-muted-foreground hover:bg-secondary"
        >
          <X className="size-4" />
        </button>
      </div>
      <label className="block text-xs text-muted-foreground">
        Target price (₹)
        <input
          type="number"
          value={target || ""}
          onChange={(e) => setTarget(Number(e.target.value))}
          className="mt-1 h-11 w-full rounded-xl border border-input bg-secondary/40 px-3.5 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/25"
          placeholder={String(product.price)}
        />
      </label>
      <div className="flex flex-wrap gap-2">
        {[
          { label: "Current", value: product.price },
          { label: "10% less", value: Math.round(product.price * 0.9) },
          { label: "MRP", value: product.mrp },
        ].map((q) => (
          <button
            key={q.label}
            type="button"
            onClick={() => setTarget(q.value)}
            className="rounded-full border border-border px-3 py-1 text-xs hover:border-primary/40 hover:bg-secondary"
          >
            {q.label} · {formatINR(q.value)}
          </button>
        ))}
      </div>
      <p className="text-xs text-muted-foreground">
        Delivered via in-app, email, SMS &amp; WhatsApp the moment it hits your price.
      </p>
      <Button variant="aurora" className="w-full" onClick={save} disabled={!(target > 0)}>
        <Bell /> Notify me at {target > 0 ? formatINR(Math.round(target)) : "…"}
      </Button>
    </div>
  );
}
