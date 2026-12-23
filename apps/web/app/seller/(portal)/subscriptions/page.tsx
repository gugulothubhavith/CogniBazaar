"use client";

import { CreditCard, Loader2, Sparkles, Store } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/lib/auth";
import {
  type SubscriptionQuote,
  subscriptionInit,
  subscriptionVerify,
  useSellerMe,
  useSubscriptionCheckout,
  useSubscriptionMine,
  useSubscriptionPlans,
  useSubscriptionQuote,
} from "@/lib/data/use-seller";
import { getPaymentConfig, openRazorpayWindow } from "@/lib/payments";
import { useRealtime } from "@/lib/realtime";

const TIERS = [
  { value: "monthly", label: "1 month" },
  { value: "half_yearly", label: "6 months" },
  { value: "yearly", label: "1 year" },
];

export default function SellerSubscriptionsPage() {
  const { user, isAuthed, ready } = useAuth();
  const router = useRouter();
  const qc = useQueryClient();
  const meQ = useSellerMe(ready && isAuthed);
  const plansQ = useSubscriptionPlans();
  const mineQ = useSubscriptionMine(ready && isAuthed);
  const quoteMut = useSubscriptionQuote();
  const checkoutMut = useSubscriptionCheckout();

  const [selectedPlan, setSelectedPlan] = useState("business_seller");
  const [selectedTier, setSelectedTier] = useState("yearly");
  const [couponCode, setCouponCode] = useState("");
  const [quote, setQuote] = useState<SubscriptionQuote | null>(null);
  const [paying, setPaying] = useState(false);

  const seller = meQ.data && meQ.data.status !== "none" ? meQ.data : null;
  const plans = plansQ.data ?? [];
  const access = seller?.access;
  const mine = mineQ.data;

  // Realtime: flip the access cards to "Active" the instant the webhook/verify
  // confirms payment — even if it lands from another tab or the gateway webhook.
  useRealtime((event) => {
    if (event === "payment:success") {
      void qc.invalidateQueries({ queryKey: ["seller-me"] });
      void qc.invalidateQueries({ queryKey: ["subscription-mine"] });
      toast.success("Subscription is now active 🎉");
    }
  }, ["payment:success"]);

  if (meQ.data?.status === "none") {
    router.replace("/seller");
    return null;
  }

  const plan = plans.find((p) => p.key === selectedPlan);

  const runQuote = () => {
    quoteMut.mutate(
      { planKey: selectedPlan, tier: selectedTier, couponCode: couponCode.trim() || undefined },
      {
        onSuccess: (q) => setQuote(q),
        onError: () => toast.error("Couldn't fetch a price. Try again."),
      },
    );
  };

  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ["seller-me"] });
    void qc.invalidateQueries({ queryKey: ["subscription-mine"] });
    setQuote(null);
    setCouponCode("");
  };

  // Real-time Razorpay checkout when configured; falls back to mock activation
  // (e.g. local demos without keys). Either way the UI flips to Active on success.
  const checkout = async () => {
    const body = { planKey: selectedPlan, tier: selectedTier, couponCode: couponCode.trim() || undefined };
    setPaying(true);
    try {
      const cfg = await getPaymentConfig().catch(() => null);
      // Plan checkouts run on Razorpay's hosted window specifically. The sandbox
      // gateway covers customer orders only, so it must not be mistaken for a
      // configured gateway here — that would send sellers to a checkout the
      // subscriptions endpoint will refuse.
      if (cfg?.provider === "razorpay" && cfg.configured) {
        const init = await subscriptionInit(body);
        if (init.free) {
          refresh();
          toast.success("Subscription activated! You're all set.");
          return;
        }
        const receipt = await openRazorpayWindow(
          {
            alreadyPaid: false,
            provider: "razorpay",
            intentId: "",
            keyId: init.keyId,
            gatewayOrderId: init.razorpayOrderId,
            amount: init.amount,
            amountPaise: init.amountPaise,
            currency: init.currency,
            breakdown: {
              subtotal: init.amount,
              platformFeeAmt: 0,
              deliveryFeeAmt: 0,
              discount: 0,
              total: init.amount,
            },
          },
          {
            name: "CogniBazaar",
            description: `${plan?.name ?? "Plan"} • ${selectedTier}`,
            prefill: { name: user?.name, email: user?.email },
          },
        );
        await subscriptionVerify({
          razorpayOrderId: receipt.gatewayOrderId,
          razorpayPaymentId: receipt.paymentId,
          razorpaySignature: receipt.signature,
        });
        refresh();
        toast.success("Payment successful — subscription active!");
      } else {
        // No gateway configured → mock activation.
        await new Promise<void>((resolve, reject) =>
          checkoutMut.mutate(body, { onSuccess: () => resolve(), onError: reject }),
        );
        refresh();
        toast.success("Subscription activated! You're all set.");
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Payment failed.";
      if (msg !== "Payment cancelled") toast.error(msg);
    } finally {
      setPaying(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold">Seller Subscriptions</h1>
        <p className="text-muted-foreground">
          Subscribe to sell on CogniBazaar and unlock AI-powered seller tools.
        </p>
      </div>

      {/* Current access */}
      <Card>
        <CardContent className="p-5">
          <h2 className="mb-3 font-display font-bold">Your access</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex items-center gap-3 rounded-xl border border-border bg-background/40 p-3">
              <Store className="size-5 text-primary" />
              <div>
                <p className="font-medium">Business Seller</p>
                <p className="text-sm text-muted-foreground">
                  {access?.businessSeller
                    ? access.businessExpiresAt
                      ? `Active until ${new Date(access.businessExpiresAt).toLocaleDateString("en-IN")}`
                      : "Active"
                    : "No active plan — required to sell"}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3 rounded-xl border border-border bg-background/40 p-3">
              <Sparkles className="size-5 text-primary" />
              <div>
                <p className="font-medium">AI Cogni</p>
                <p className="text-sm text-muted-foreground">
                  {access?.aiCogni
                    ? access.aiExpiresAt
                      ? `Active until ${new Date(access.aiExpiresAt).toLocaleDateString("en-IN")}`
                      : "Active"
                    : "Not subscribed"}
                </p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Plan cards */}
      <div className="grid gap-4 sm:grid-cols-2">
        {plans.map((p) => (
          <button
            type="button"
            key={p.key}
            onClick={() => {
              setSelectedPlan(p.key);
              setQuote(null);
            }}
            className={`rounded-2xl border-2 p-5 text-left transition-all hover:shadow-glow ${
              selectedPlan === p.key ? "border-primary bg-primary/5" : "border-border bg-card"
            }`}
          >
            <div className="flex items-center gap-3">
              <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-violet-500/30 to-fuchsia-500/30">
                {p.key === "ai_cogni" ? <Sparkles className="size-4" /> : <Store className="size-4" />}
              </div>
              <div>
                <h3 className="font-bold">{p.name}</h3>
                {p.required && (
                  <span className="text-xs font-medium text-amber-500">Required to sell products</span>
                )}
              </div>
            </div>
            <p className="mt-2 line-clamp-2 text-sm text-muted-foreground">{p.description}</p>
            <div className="mt-3 grid grid-cols-3 gap-1.5 text-center text-sm">
              <div className="rounded-lg bg-background/40 py-1.5">
                <p className="font-bold">₹{p.priceMonthly.toLocaleString("en-IN")}</p>
                <p className="text-xs text-muted-foreground">1 mo</p>
              </div>
              <div className="rounded-lg bg-background/40 py-1.5">
                <p className="font-bold">₹{p.priceHalf.toLocaleString("en-IN")}</p>
                <p className="text-xs text-muted-foreground">6 mo</p>
              </div>
              <div className="rounded-lg bg-background/40 py-1.5">
                <p className="font-bold">₹{p.priceYearly.toLocaleString("en-IN")}</p>
                <p className="text-xs text-muted-foreground">1 yr</p>
              </div>
            </div>
          </button>
        ))}
      </div>

      {/* Checkout */}
      {plan && (
        <Card>
          <CardContent className="p-5">
            <h2 className="mb-4 font-display font-bold">Subscribe to {plan.name}</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Billing period</Label>
                <Select
                  value={selectedTier}
                  onChange={(v) => {
                    setSelectedTier(v);
                    setQuote(null);
                  }}
                  options={TIERS}
                  ariaLabel="Billing period"
                />
              </div>
              <div className="space-y-1.5">
                <Label>Coupon code (optional)</Label>
                <Input
                  value={couponCode}
                  onChange={(e) => {
                    setCouponCode(e.target.value.toUpperCase());
                    setQuote(null);
                  }}
                  placeholder="SELLER20"
                  className="font-mono"
                />
              </div>
            </div>
            <Button variant="outline" className="mt-4" onClick={runQuote} disabled={quoteMut.isPending}>
              {quoteMut.isPending && <Loader2 className="animate-spin" />} Preview price
            </Button>

            {quote && (
              <div className="mt-4 rounded-xl border border-border bg-background/40 p-4">
                <div className="space-y-1 text-sm">
                  <div className="flex justify-between">
                    <span>Base price ({quote.months} months)</span>
                    <span className="font-mono">₹{quote.basePrice.toLocaleString("en-IN")}</span>
                  </div>
                  {quote.discount > 0 && (
                    <div className="flex justify-between text-green-600">
                      <span>Coupon discount</span>
                      <span className="font-mono">−₹{quote.discount.toLocaleString("en-IN")}</span>
                    </div>
                  )}
                  <div className="flex justify-between border-t border-border pt-1.5 font-bold">
                    <span>You pay</span>
                    <span className="font-mono text-lg">₹{quote.payable.toLocaleString("en-IN")}</span>
                  </div>
                </div>
                {quote.coupon && !quote.coupon.valid && (
                  <p className="mt-2 text-xs text-destructive">{quote.coupon.message}</p>
                )}
                <Button
                  variant="aurora"
                  className="mt-3 w-full"
                  onClick={checkout}
                  disabled={paying}
                >
                  {paying ? <Loader2 className="animate-spin" /> : <CreditCard />} Pay ₹
                  {quote.payable.toLocaleString("en-IN")} (mock)
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Purchase history */}
      {mine && mine.subscriptions.length > 0 && (
        <Card>
          <CardContent className="p-5">
            <h2 className="mb-3 font-display font-bold">Purchase history</h2>
            <div className="space-y-2">
              {mine.subscriptions.map((s) => (
                <div
                  key={s.id}
                  className="flex items-center justify-between rounded-xl border border-border bg-background/40 p-3 text-sm"
                >
                  <div>
                    <p className="font-medium">
                      {s.planKey === "business_seller" ? "Business Seller" : "AI Cogni"} — {s.tier}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Expires {new Date(s.expiresAt).toLocaleDateString("en-IN")}
                    </p>
                  </div>
                  <span className="font-mono font-bold">₹{s.amountPaid.toLocaleString("en-IN")}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
