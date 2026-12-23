"use client";

import { ProductImage } from "@/components/product/product-image";
import { Button } from "@/components/ui/button";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { type PriceBreakdown, quoteCart } from "@/lib/payments";
import { selectSubtotal, useCart } from "@/lib/store/cart";
import { formatINR } from "@/lib/utils";
import { ArrowRight, Loader2, Minus, Plus, ShieldCheck, Tag, Trash2, Truck } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

type CouponQuote = {
  valid: boolean;
  code: string;
  discount: number;
  freeShipping: boolean;
  type: string;
  message: string;
};

/**
 * The basket.
 *
 * Editing only — paying happens at /checkout. Keeping the two apart means the
 * quantity steppers can never change what is being paid for mid-transaction.
 *
 * The totals shown here come from the same server quote the payment will use,
 * so the figure the shopper decides on is the figure they are charged.
 */
export default function CartPage() {
  const items = useCart((s) => s.items);
  const setQty = useCart((s) => s.setQty);
  const remove = useCart((s) => s.remove);
  const clear = useCart((s) => s.clear);
  const appliedCode = useCart((s) => s.couponCode);
  const setCoupon = useCart((s) => s.setCoupon);
  const subtotal = useCart(selectSubtotal);
  const { isAuthed, ready } = useAuth();
  const router = useRouter();

  const [couponInput, setCouponInput] = useState("");
  const [applying, setApplying] = useState(false);
  const [quote, setQuote] = useState<CouponQuote | null>(null);
  const [breakdown, setBreakdown] = useState<PriceBreakdown | null>(null);
  const [quoting, setQuoting] = useState(false);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const payItems = useMemo(
    () =>
      items
        .map((i) => ({ productId: i.productId ?? i.id, qty: i.qty }))
        .filter((i) => Boolean(i.productId)),
    [items],
  );

  // Re-validate the applied coupon whenever the basket changes: a code that
  // needed a ₹999 minimum must stop applying when an item is removed.
  useEffect(() => {
    if (!appliedCode || items.length === 0) {
      setQuote(null);
      return;
    }
    let cancelled = false;
    apiFetch<CouponQuote>("/api/coupons/validate", {
      method: "POST",
      auth: false,
      body: { code: appliedCode, subtotal, itemCount: items.length },
    })
      .then((q) => {
        if (cancelled) return;
        setQuote(q);
        if (!q.valid) {
          setCoupon(null);
          toast.error(q.message || "Coupon no longer applies");
        }
      })
      .catch(() => {
        if (!cancelled) setQuote(null);
      });
    return () => {
      cancelled = true;
    };
  }, [appliedCode, subtotal, items.length, setCoupon]);

  // Server-quoted totals. The browser adds nothing up itself.
  useEffect(() => {
    if (!mounted || payItems.length === 0) {
      setBreakdown(null);
      return;
    }
    let cancelled = false;
    setQuoting(true);
    quoteCart(payItems, appliedCode ?? undefined)
      .then((b) => !cancelled && setBreakdown(b))
      .catch(() => !cancelled && setBreakdown(null))
      .finally(() => !cancelled && setQuoting(false));
    return () => {
      cancelled = true;
    };
  }, [mounted, payItems, appliedCode]);

  async function applyCoupon() {
    const code = couponInput.trim().toUpperCase();
    if (!code) {
      toast.error("Enter a coupon code");
      return;
    }
    setApplying(true);
    try {
      const q = await apiFetch<CouponQuote>("/api/coupons/validate", {
        method: "POST",
        auth: false,
        body: { code, subtotal, itemCount: items.length },
      });
      if (q.valid) {
        setCoupon(q.code);
        setQuote(q);
        toast.success(q.message);
      } else {
        toast.error(q.message || "That code isn't valid");
      }
    } catch {
      toast.error("Couldn't check that code — try again");
    } finally {
      setApplying(false);
    }
  }

  function removeCoupon() {
    setCoupon(null);
    setQuote(null);
    setCouponInput("");
  }

  function goToCheckout() {
    if (!ready) return;
    if (!isAuthed) {
      toast.error("Please sign in to check out");
      router.push("/login?next=/checkout");
      return;
    }
    if (payItems.length === 0) {
      toast.error("Your cart has no purchasable items");
      return;
    }
    router.push("/checkout");
  }

  if (!mounted) return <div className="container min-h-[50vh] py-20" />;

  if (items.length === 0) {
    return (
      <div className="container grid min-h-[50vh] place-items-center py-20 text-center">
        <div>
          <div className="mx-auto mb-4 grid size-20 place-items-center rounded-3xl bg-secondary text-4xl">
            🛒
          </div>
          <h1 className="font-display text-2xl font-bold">Your cart is empty</h1>
          <p className="mt-2 text-muted-foreground">Discover something you'll love.</p>
          <Button asChild variant="aurora" size="lg" className="mt-6">
            <Link href="/categories">
              Start shopping <ArrowRight />
            </Link>
          </Button>
        </div>
      </div>
    );
  }

  const mrpTotal = items.reduce((n, i) => n + (i.mrp ?? i.price) * i.qty, 0);
  const savings = mrpTotal - subtotal;

  return (
    <div className="container py-8">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="font-display text-3xl font-bold">
          Shopping cart{" "}
          <span className="text-lg font-medium text-muted-foreground">({items.length})</span>
        </h1>
        <button
          type="button"
          onClick={() => {
            clear();
            toast.success("Cart cleared");
          }}
          className="text-sm text-muted-foreground hover:text-destructive"
        >
          Clear cart
        </button>
      </div>

      <div className="grid gap-8 lg:grid-cols-[1fr_360px]">
        <div className="space-y-3">
          {items.map((i) => (
            <div key={i.id} className="flex gap-4 rounded-2xl border border-border bg-card/40 p-4">
              <Link
                href={`/product/${i.productId ?? i.id}`}
                className="group relative size-24 shrink-0 overflow-hidden rounded-xl bg-secondary"
              >
                <ProductImage
                  src={i.image}
                  alt={i.title}
                  emoji={i.emoji ?? "📦"}
                  gradient={i.gradient ?? "bg-secondary"}
                  emojiClass="text-4xl"
                  sizes="96px"
                />
              </Link>
              <div className="flex flex-1 flex-col">
                <Link
                  href={`/product/${i.productId ?? i.id}`}
                  className="font-semibold leading-snug hover:text-primary"
                >
                  {i.title}
                </Link>
                {i.size && (
                  <span className="mt-1 inline-flex w-fit items-center rounded-md border border-border bg-secondary/60 px-2 py-0.5 text-xs text-muted-foreground">
                    Size: {i.size}
                  </span>
                )}
                <div className="mt-1 flex items-center gap-2">
                  <span className="font-display text-lg font-bold">{formatINR(i.price)}</span>
                  {i.mrp && i.mrp > i.price && (
                    <span className="text-sm text-muted-foreground line-through">
                      {formatINR(i.mrp)}
                    </span>
                  )}
                </div>

                <div className="mt-auto flex items-center justify-between pt-3">
                  <div className="inline-flex items-center rounded-lg border border-border">
                    <button
                      type="button"
                      className="grid size-9 place-items-center hover:bg-secondary"
                      onClick={() => setQty(i.id, i.qty - 1)}
                      aria-label="Decrease"
                    >
                      <Minus className="size-4" />
                    </button>
                    <span className="w-9 text-center text-sm font-semibold">{i.qty}</span>
                    <button
                      type="button"
                      className="grid size-9 place-items-center hover:bg-secondary"
                      onClick={() => setQty(i.id, i.qty + 1)}
                      aria-label="Increase"
                    >
                      <Plus className="size-4" />
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      remove(i.id);
                      toast("Removed from cart");
                    }}
                    className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-destructive"
                  >
                    <Trash2 className="size-4" /> Remove
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Summary */}
        <div className="lg:sticky lg:top-28 lg:self-start">
          <div className="rounded-2xl border border-border bg-card/40 p-5">
            <h2 className="font-display text-lg font-bold">Order summary</h2>

            {appliedCode && quote?.valid ? (
              <div className="mt-4 flex items-center justify-between rounded-lg border border-success/40 bg-success/10 px-3 py-2 text-sm">
                <span className="inline-flex items-center gap-1.5 font-medium text-success">
                  <Tag className="size-4" /> {appliedCode} applied
                </span>
                <button
                  type="button"
                  onClick={removeCoupon}
                  className="text-xs text-muted-foreground hover:text-destructive"
                >
                  Remove
                </button>
              </div>
            ) : (
              <div className="mt-4 flex gap-2">
                <div className="relative flex-1">
                  <Tag className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                  <input
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        applyCoupon();
                      }
                    }}
                    placeholder="Coupon code"
                    className="h-10 w-full rounded-lg border border-input bg-secondary/50 pl-9 text-sm uppercase outline-none focus:border-primary"
                  />
                </div>
                <Button variant="secondary" onClick={applyCoupon} disabled={applying}>
                  {applying ? <Loader2 className="size-4 animate-spin" /> : "Apply"}
                </Button>
              </div>
            )}

            <dl className="mt-5 space-y-2.5 text-sm">
              <Row label={`Subtotal (${items.length} items)`} value={formatINR(subtotal)} />
              {savings > 0 ? (
                <Row label="Savings" value={`– ${formatINR(savings)}`} accent />
              ) : null}
              {breakdown && breakdown.platformFeeAmt > 0 ? (
                <Row label="Platform fee" value={formatINR(breakdown.platformFeeAmt)} />
              ) : null}
              {breakdown && breakdown.discount > 0 ? (
                <Row
                  label={`Coupon (${appliedCode})`}
                  value={`– ${formatINR(breakdown.discount)}`}
                  accent
                />
              ) : null}
              <Row
                label="Delivery"
                value={
                  quoting || !breakdown
                    ? "—"
                    : breakdown.deliveryFeeAmt > 0
                      ? formatINR(breakdown.deliveryFeeAmt)
                      : "FREE"
                }
                accent={breakdown?.deliveryFeeAmt === 0}
              />
              <div className="my-2 h-px bg-border" />
              <div className="flex items-center justify-between">
                <dt className="font-display text-base font-bold">Total</dt>
                <dd className="font-display text-xl font-extrabold">
                  {quoting || !breakdown ? (
                    <Loader2 className="size-4 animate-spin text-muted-foreground" />
                  ) : (
                    formatINR(breakdown.total)
                  )}
                </dd>
              </div>
            </dl>

            <Button
              variant="aurora"
              size="lg"
              className="mt-5 w-full"
              disabled={quoting}
              onClick={goToCheckout}
            >
              Proceed to checkout <ArrowRight className="size-4" />
            </Button>

            <p className="mt-4 flex items-start gap-2 text-xs text-muted-foreground">
              <ShieldCheck className="mt-0.5 size-3.5 shrink-0 text-success" />
              <span>Pay securely by card, UPI, netbanking or wallet.</span>
            </p>
            <p className="mt-2 flex items-start gap-2 text-xs text-muted-foreground">
              <Truck className="mt-0.5 size-3.5 shrink-0" />
              <span>
                Delivery is by an external courier — you'll see their estimated window before it
                ships.
              </span>
            </p>
          </div>
        </div>
      </div>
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
