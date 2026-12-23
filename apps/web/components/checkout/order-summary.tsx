"use client";

import { ProductImage } from "@/components/product/product-image";
import type { PriceBreakdown } from "@/lib/payments";
import type { CartItem } from "@/lib/store/cart";
import { formatINR } from "@/lib/utils";
import { Loader2, ShieldCheck, Truck } from "lucide-react";

/**
 * What the shopper is about to pay for.
 *
 * Every figure comes from the server quote — nothing here is computed in the
 * browser. A total added up client-side is a guess at what the payment will
 * charge, and the two drifting apart is how a shopper sees one number and is
 * billed another.
 */
export function OrderSummary({
  items,
  breakdown,
  loading,
  couponCode,
}: {
  items: CartItem[];
  breakdown: PriceBreakdown | null;
  loading: boolean;
  couponCode?: string | null;
}) {
  return (
    <div className="rounded-2xl border border-border bg-card/40 p-5">
      <h2 className="font-display text-lg font-bold">Order summary</h2>

      <ul className="mt-4 space-y-3">
        {items.map((i) => (
          <li key={i.id} className="flex gap-3">
            <span className="relative size-12 shrink-0 overflow-hidden rounded-lg bg-secondary">
              <ProductImage
                src={i.image}
                alt={i.title}
                emoji={i.emoji ?? "📦"}
                gradient={i.gradient ?? "bg-secondary"}
                emojiClass="text-xl"
                sizes="48px"
              />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium">{i.title}</span>
              <span className="block text-xs text-muted-foreground">
                Qty {i.qty}
                {i.size ? ` · Size ${i.size}` : ""}
              </span>
            </span>
            <span className="text-sm font-semibold">{formatINR(i.price * i.qty)}</span>
          </li>
        ))}
      </ul>

      <div className="my-4 h-px bg-border" />

      {loading || !breakdown ? (
        <div className="flex items-center gap-2 py-4 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" /> Checking prices…
        </div>
      ) : (
        <dl className="space-y-2.5 text-sm">
          <Row label="Items" value={formatINR(breakdown.subtotal)} />
          {breakdown.platformFeeAmt > 0 ? (
            <Row label="Platform fee" value={formatINR(breakdown.platformFeeAmt)} />
          ) : null}
          <Row
            label="Delivery"
            value={breakdown.deliveryFeeAmt > 0 ? formatINR(breakdown.deliveryFeeAmt) : "FREE"}
            accent={breakdown.deliveryFeeAmt === 0}
          />
          {breakdown.discount > 0 ? (
            <Row
              label={couponCode ? `Coupon (${couponCode})` : "Discount"}
              value={`– ${formatINR(breakdown.discount)}`}
              accent
            />
          ) : null}
          <div className="my-2 h-px bg-border" />
          <div className="flex items-center justify-between">
            <dt className="font-display text-base font-bold">Total payable</dt>
            <dd className="font-display text-xl font-extrabold">{formatINR(breakdown.total)}</dd>
          </div>
        </dl>
      )}

      <p className="mt-4 flex items-start gap-2 text-xs text-muted-foreground">
        <Truck className="mt-0.5 size-3.5 shrink-0" />
        <span>
          Delivery is handled by an external courier. You'll get their estimated window and a
          tracking link once the parcel is collected — we don't promise a date we don't control.
        </span>
      </p>
      <p className="mt-2 flex items-start gap-2 text-xs text-muted-foreground">
        <ShieldCheck className="mt-0.5 size-3.5 shrink-0 text-success" />
        <span>Your card details go straight to the payment gateway. We never see them.</span>
      </p>
    </div>
  );
}

function Row({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className="flex items-center justify-between">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className={accent ? "font-medium text-success" : "font-medium"}>{value}</dd>
    </div>
  );
}
