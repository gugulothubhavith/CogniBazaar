"use client";

import { AddressStep } from "@/components/checkout/address-step";
import { OrderSummary } from "@/components/checkout/order-summary";
import { SandboxWindow } from "@/components/checkout/sandbox-window";
import { ProductImage } from "@/components/product/product-image";
import { Button } from "@/components/ui/button";
import { ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import {
  PaymentCancelled,
  type PaymentConfig,
  type PaymentReceipt,
  type PendingPayment,
  type PriceBreakdown,
  getPaymentConfig,
  initOrderPayment,
  newIdempotencyKey,
  openRazorpayWindow,
  quoteCart,
  verifyOrderPayment,
} from "@/lib/payments";
import { type CartItem, useCart } from "@/lib/store/cart";
import { formatINR } from "@/lib/utils";
import {
  ArrowLeft,
  CheckCircle2,
  CreditCard,
  Loader2,
  Lock,
  MapPin,
  Package,
  TriangleAlert,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

/**
 * Checkout: address → review → payment → confirmation.
 *
 * Split out of the cart deliberately. The cart is a scratchpad the shopper edits
 * freely; checkout is a commitment, and mixing the two meant the "pay" button
 * sat next to quantity steppers that silently changed what was being paid for.
 *
 * Money rules that hold at every step:
 *  - Totals are quoted by the server. The cart's own arithmetic is display-only.
 *  - One idempotency key per attempt, regenerated when the basket changes, so a
 *    double-click or a retry after a dropped response cannot charge twice.
 *  - The order is created only after the gateway signature verifies. An
 *    abandoned or declined payment leaves no order behind.
 */

type Step = "address" | "review" | "done";

const STEPS: { id: Step; label: string; icon: typeof MapPin }[] = [
  { id: "address", label: "Delivery", icon: MapPin },
  { id: "review", label: "Review & pay", icon: CreditCard },
  { id: "done", label: "Confirmed", icon: CheckCircle2 },
];

export default function CheckoutPage() {
  const router = useRouter();
  const { user, isAuthed, ready } = useAuth();
  const items = useCart((s) => s.items);
  const couponCode = useCart((s) => s.couponCode);
  const clearCart = useCart((s) => s.clear);

  const [step, setStep] = useState<Step>("address");
  const [addressId, setAddressId] = useState<string | null>(null);
  const [breakdown, setBreakdown] = useState<PriceBreakdown | null>(null);
  const [quoting, setQuoting] = useState(true);
  const [config, setConfig] = useState<PaymentConfig | null>(null);
  const [paying, setPaying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [placedOrderId, setPlacedOrderId] = useState<string | null>(null);
  const [sandboxPayment, setSandboxPayment] = useState<PendingPayment | null>(null);

  // The cart is persisted, so on a hard load `items` is briefly empty before
  // zustand rehydrates. Redirecting on that empty frame bounces shoppers out of
  // their own checkout, so we wait for the first paint.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const payItems = useMemo(
    () =>
      items
        .map((i) => ({ productId: i.productId ?? i.id, qty: i.qty }))
        .filter((i) => Boolean(i.productId)),
    [items],
  );

  // A stable signature of what is being bought, and for how much. When it
  // changes the basket is a different basket, so the previous attempt's key must
  // not be reused — replaying it against a new total is refused server-side.
  const basketSignature = useMemo(
    () =>
      [...payItems.map((i) => `${i.productId}x${i.qty}`).sort(), `coupon:${couponCode ?? ""}`].join(
        "|",
      ),
    [payItems, couponCode],
  );
  const attemptKey = useRef({ signature: "", key: newIdempotencyKey() });
  if (attemptKey.current.signature !== basketSignature) {
    attemptKey.current = { signature: basketSignature, key: newIdempotencyKey() };
  }

  // ── Guards ──
  useEffect(() => {
    if (!ready || !mounted) return;
    if (!isAuthed) {
      router.replace("/login?next=/checkout");
      return;
    }
    if (payItems.length === 0 && step !== "done") router.replace("/cart");
  }, [ready, mounted, isAuthed, payItems.length, step, router]);

  // ── Server quote ──
  useEffect(() => {
    if (!mounted || payItems.length === 0) return;
    let cancelled = false;
    setQuoting(true);
    quoteCart(payItems, couponCode ?? undefined)
      .then((q) => !cancelled && setBreakdown(q))
      .catch(() => !cancelled && setError("Couldn't price your basket. Refresh and try again."))
      .finally(() => !cancelled && setQuoting(false));
    return () => {
      cancelled = true;
    };
  }, [mounted, payItems, couponCode]);

  useEffect(() => {
    getPaymentConfig()
      .then(setConfig)
      .catch(() => setConfig(null));
  }, []);

  /** Verify the receipt, place the order, and clear the basket. */
  const completeWithReceipt = useCallback(
    async (receipt: PaymentReceipt) => {
      const res = await verifyOrderPayment(receipt);
      clearCart();
      setPlacedOrderId(res.order?.id ?? null);
      setStep("done");
    },
    [clearCart],
  );

  async function pay() {
    if (!addressId || payItems.length === 0) return;
    setPaying(true);
    setError(null);
    try {
      const init = await initOrderPayment({
        items: payItems,
        addressId,
        ...(couponCode ? { couponCode } : {}),
        idempotencyKey: attemptKey.current.key,
      });

      // The key was replayed after the payment had already gone through — show
      // the order rather than charging again.
      if (init.alreadyPaid) {
        clearCart();
        setPlacedOrderId(init.orderId);
        setStep("done");
        return;
      }

      if (init.provider === "sandbox") {
        // The sandbox window drives the rest; it calls back into onPaid.
        setSandboxPayment(init);
        return;
      }

      const receipt = await openRazorpayWindow(init, {
        name: "CogniBazaar",
        description: `${payItems.length} item${payItems.length === 1 ? "" : "s"}`,
        prefill: { name: user?.name, email: user?.email },
      });
      await completeWithReceipt(receipt);
    } catch (err) {
      handlePaymentError(err);
    } finally {
      setPaying(false);
    }
  }

  function handlePaymentError(err: unknown) {
    if (err instanceof PaymentCancelled) {
      // Closing the window is a decision, not a fault. Say nothing alarming.
      setError(null);
      return;
    }
    setError(
      err instanceof ApiError
        ? err.message
        : "We couldn't complete the payment. No money has been taken — please try again.",
    );
  }

  if (!ready || !mounted) return <div className="container min-h-[60vh] py-20" />;

  const payLabel = paying
    ? "Opening payment…"
    : breakdown
      ? `Pay ${formatINR(breakdown.total)}`
      : "Pay";
  const payDisabled = paying || quoting || !breakdown || !addressId;

  return (
    // Bottom padding on phones clears the fixed action bar.
    <div className="container max-w-5xl py-6 pb-32 sm:py-8 lg:pb-8">
      <StepRail current={step} />

      {step === "done" ? (
        <Confirmation orderId={placedOrderId} />
      ) : (
        <div className="mt-6 grid gap-6 lg:mt-8 lg:grid-cols-[1fr_360px] lg:gap-8">
          {/* A pricing failure used to be invisible on the address step: the
              total showed "…" forever and the button stayed disabled with no
              reason given. The message belongs wherever the shopper is. */}
          {error && !breakdown ? (
            <p className="flex items-start gap-2 rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive lg:col-span-2">
              <TriangleAlert className="mt-0.5 size-4 shrink-0" />
              <span>{error}</span>
            </p>
          ) : null}

          {/* On a phone the sidebar summary lands below the whole address list,
              so what you're buying and what it costs are off-screen at the
              moment you choose where to send it. This compact strip puts both
              back at the top; the full panel still renders below on desktop. */}
          <MobileSummary items={items} breakdown={breakdown} loading={quoting} />

          <div>
            {step === "address" ? (
              <section aria-labelledby="address-heading">
                <h1 id="address-heading" className="font-display text-2xl font-bold">
                  Where should this go?
                </h1>
                <p className="mt-1 mb-5 text-muted-foreground">
                  Pick a saved address or add a new one.
                </p>
                <AddressStep
                  selectedId={addressId}
                  onSelect={setAddressId}
                  onContinue={() => setStep("review")}
                />
              </section>
            ) : (
              <section aria-labelledby="review-heading">
                <button
                  type="button"
                  onClick={() => setStep("address")}
                  className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
                >
                  <ArrowLeft className="size-4" /> Change delivery address
                </button>
                <h1 id="review-heading" className="font-display text-2xl font-bold">
                  Review and pay
                </h1>
                <p className="mt-1 text-muted-foreground">
                  Check the total, then complete the payment to place your order.
                </p>

                <div className="mt-6 rounded-2xl border border-border bg-card/40 p-5">
                  <div className="flex items-start gap-3">
                    <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/15 text-primary">
                      <Lock className="size-5" />
                    </span>
                    <div className="min-w-0">
                      <h2 className="font-semibold">
                        {config?.provider === "sandbox"
                          ? "Sandbox payment"
                          : "Cards · UPI · Netbanking · Wallets"}
                      </h2>
                      <p className="text-sm text-muted-foreground">
                        {config?.provider === "sandbox"
                          ? "This server runs the simulated gateway — no real money moves."
                          : "You'll complete the payment in the gateway's own secure window."}
                      </p>
                    </div>
                  </div>

                  {error ? (
                    <p className="mt-4 flex items-start gap-2 rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
                      <TriangleAlert className="mt-0.5 size-4 shrink-0" />
                      <span>{error}</span>
                    </p>
                  ) : null}

                  {/* The phone gets this button in the fixed bar below instead,
                      where it is reachable without scrolling to find it. */}
                  <Button
                    variant="aurora"
                    size="lg"
                    className="mt-5 hidden w-full sm:flex"
                    disabled={payDisabled}
                    onClick={pay}
                  >
                    {paying ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      <Lock className="size-4" />
                    )}
                    {payLabel}
                  </Button>
                  <p className="mt-3 hidden text-center text-xs text-muted-foreground sm:block">
                    Your order is placed only once the payment is confirmed.
                  </p>
                </div>
              </section>
            )}
          </div>

          <div className="hidden lg:sticky lg:top-28 lg:block lg:self-start">
            <OrderSummary
              items={items}
              breakdown={breakdown}
              loading={quoting}
              couponCode={couponCode}
            />
          </div>
        </div>
      )}

      {/* ── Phone action bar ──
          One primary action, always in reach, showing the exact amount so the
          figure and the button are never separated by a scroll. */}
      {step !== "done" ? (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur sm:hidden">
          <div className="px-4 py-3">
            {step === "address" ? (
              <Button
                variant="aurora"
                size="lg"
                className="h-[52px] w-full text-[15px]"
                disabled={!addressId}
                onClick={() => setStep("review")}
              >
                <MapPin className="size-5" /> Deliver here
              </Button>
            ) : (
              <Button
                variant="aurora"
                size="lg"
                className="h-[52px] w-full text-[15px]"
                disabled={payDisabled}
                onClick={pay}
              >
                {paying ? <Loader2 className="size-5 animate-spin" /> : <Lock className="size-5" />}
                {payLabel}
              </Button>
            )}
          </div>
        </div>
      ) : null}

      <SandboxWindow
        payment={sandboxPayment}
        open={sandboxPayment !== null}
        onPaid={async (receipt) => {
          setSandboxPayment(null);
          setPaying(true);
          try {
            await completeWithReceipt(receipt);
          } catch (err) {
            handlePaymentError(err);
          } finally {
            setPaying(false);
          }
        }}
        onCancel={(reason) => {
          setSandboxPayment(null);
          setPaying(false);
          handlePaymentError(reason);
        }}
      />
    </div>
  );
}

/**
 * A collapsed order summary for phones: what you're buying and what it costs,
 * above the fold, expandable for the full breakdown.
 */
function MobileSummary({
  items,
  breakdown,
  loading,
}: {
  items: Pick<CartItem, "id" | "title" | "qty" | "image" | "emoji" | "gradient">[];
  breakdown: PriceBreakdown | null;
  loading: boolean;
}) {
  const count = items.reduce((n, i) => n + i.qty, 0);

  return (
    <details className="rounded-2xl border border-border bg-card/40 lg:hidden">
      <summary className="flex cursor-pointer items-center gap-3 p-4">
        <span className="flex -space-x-2">
          {items.slice(0, 3).map((i) => (
            <span
              key={i.id}
              className="relative size-9 overflow-hidden rounded-lg border border-border bg-secondary"
            >
              <ProductImage
                src={i.image}
                alt={i.title}
                emoji={i.emoji ?? "📦"}
                gradient={i.gradient ?? "bg-secondary"}
                emojiClass="text-base"
                sizes="36px"
              />
            </span>
          ))}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold">
            {count} item{count === 1 ? "" : "s"}
          </span>
          <span className="block text-xs text-muted-foreground">Tap to see the breakdown</span>
        </span>
        <span className="font-display text-lg font-extrabold">
          {loading || !breakdown ? "…" : formatINR(breakdown.total)}
        </span>
      </summary>
      <div className="border-t border-border px-4 pb-4 pt-3">
        <ul className="space-y-2.5">
          {items.map((i) => (
            <li key={i.id} className="flex items-center gap-2 text-sm">
              <span className="truncate">{i.title}</span>
              <span className="ml-auto shrink-0 text-muted-foreground">× {i.qty}</span>
            </li>
          ))}
        </ul>
        {breakdown ? (
          <dl className="mt-3 space-y-1.5 border-t border-border pt-3 text-sm">
            <SummaryRow label="Items" value={formatINR(breakdown.subtotal)} />
            {breakdown.platformFeeAmt > 0 ? (
              <SummaryRow label="Platform fee" value={formatINR(breakdown.platformFeeAmt)} />
            ) : null}
            <SummaryRow
              label="Delivery"
              value={breakdown.deliveryFeeAmt > 0 ? formatINR(breakdown.deliveryFeeAmt) : "FREE"}
            />
            {breakdown.discount > 0 ? (
              <SummaryRow label="Discount" value={`– ${formatINR(breakdown.discount)}`} />
            ) : null}
          </dl>
        ) : null}
      </div>
    </details>
  );
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="font-medium">{value}</dd>
    </div>
  );
}

function StepRail({ current }: { current: Step }) {
  const currentIndex = STEPS.findIndex((s) => s.id === current);
  return (
    <ol className="flex items-center gap-2 sm:gap-4">
      {STEPS.map((s, i) => {
        const Icon = s.icon;
        const state = i < currentIndex ? "done" : i === currentIndex ? "active" : "todo";
        return (
          <li key={s.id} className="flex flex-1 items-center gap-2">
            <span
              className={`grid size-8 shrink-0 place-items-center rounded-full border text-xs font-semibold ${
                state === "active"
                  ? "border-primary bg-primary text-primary-foreground"
                  : state === "done"
                    ? "border-success/50 bg-success/15 text-success"
                    : "border-border text-muted-foreground"
              }`}
            >
              <Icon className="size-4" />
            </span>
            {/* The label for the step you're on stays visible on a phone —
                three unlabelled icons tell nobody where they are. */}
            <span
              className={`whitespace-nowrap text-sm font-medium sm:inline ${
                state === "active" ? "inline" : "hidden"
              } ${state === "todo" ? "text-muted-foreground" : ""}`}
            >
              {s.label}
            </span>
            {i < STEPS.length - 1 ? (
              <span
                className={`h-px flex-1 ${i < currentIndex ? "bg-success/50" : "bg-border"}`}
                aria-hidden
              />
            ) : null}
          </li>
        );
      })}
    </ol>
  );
}

function Confirmation({ orderId }: { orderId: string | null }) {
  return (
    <div className="mx-auto mt-10 max-w-lg rounded-3xl border border-border bg-card/40 p-8 text-center">
      <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-success/15 text-success">
        <CheckCircle2 className="size-7" />
      </span>
      <h1 className="mt-4 font-display text-2xl font-bold">Payment confirmed</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Your order is placed and the seller has been notified. You'll get the courier's tracking
        link as soon as the parcel is collected.
      </p>
      {orderId ? (
        <p className="mt-3 font-mono text-xs text-muted-foreground">Order {orderId}</p>
      ) : null}

      <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
        <Button asChild variant="aurora">
          <Link href="/account/orders">
            <Package className="size-4" /> Track your order
          </Link>
        </Button>
        <Button asChild variant="secondary">
          <Link href="/categories">Keep shopping</Link>
        </Button>
      </div>

      <p className="mt-5 text-xs text-muted-foreground">
        Your tax invoice becomes available to download once the order is delivered.
      </p>
    </div>
  );
}
