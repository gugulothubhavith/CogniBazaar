"use client";

import {
  AlertTriangle,
  Boxes,
  CheckCircle2,
  IndianRupee,
  Lightbulb,
  Package,
  ShoppingBag,
  Store,
} from "lucide-react";
import Link from "next/link";
import { ProductImage } from "@/components/product/product-image";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth";
import {
  type SellerProfile,
  isSellerProfile,
  useSellerDashboard,
  useSellerMe,
} from "@/lib/data/use-seller";
import { formatCompactINR, formatINR } from "@/lib/utils";
import { SellerProfileForm } from "./seller-profile-form";

/**
 * Live seller hub — fetches /api/sellers/me and gates on status:
 *  none → become-a-seller CTA · pending → banner (+ draft prep) ·
 *  rejected → reason · approved → full dashboard stats + profile editor.
 */
export function SellerHub() {
  const { isAuthed, ready } = useAuth();
  const me = useSellerMe(ready && isAuthed);

  if (!ready) return <Skeleton />;

  if (!isAuthed) {
    return (
      <Panel
        icon={<Store className="size-7" />}
        title="Sign in to access your seller hub"
        body="Log in or register a seller account to manage your store, products and orders."
        cta={{ href: "/login?role=seller", label: "Sign in" }}
      />
    );
  }

  if (me.isLoading) return <Skeleton />;

  if (me.isError || !me.data) {
    return (
      <Panel
        icon={<AlertTriangle className="size-7" />}
        title="Couldn't load your seller profile"
        body="The seller API may be offline. Make sure the API is running on :4000 and try again."
      />
    );
  }

  if (me.data.status === "none") {
    return (
      <Panel
        icon={<Store className="size-7" />}
        title="Become a seller"
        body="You don't have a seller profile yet. Register your business to start listing products and reach millions of buyers."
        cta={{ href: "/login?role=seller&mode=register", label: "Register your business" }}
      />
    );
  }

  const profile = me.data as SellerProfile;

  if (profile.status === "rejected") {
    return (
      <div className="space-y-6">
        <div className="rounded-2xl border border-destructive/40 bg-destructive/10 p-5">
          <div className="flex items-center gap-2 font-semibold text-destructive">
            <AlertTriangle className="size-5" /> Application rejected
          </div>
          <p className="mt-2 text-sm text-muted-foreground">
            {profile.rejectReason || "Your seller application was not approved. Please review your details and contact support."}
          </p>
        </div>
        <SellerProfileForm profile={profile} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {profile.status !== "approved" && (
        <div className="rounded-2xl border border-warning/40 bg-warning/10 p-5">
          <div className="flex items-center gap-2 font-semibold text-warning">
            <AlertTriangle className="size-5" />
            {profile.status === "suspended" ? "Account suspended" : "Pending admin approval"}
          </div>
          <p className="mt-2 text-sm text-muted-foreground">
            {profile.status === "suspended"
              ? "Your seller account is currently suspended. Please contact support."
              : "Your seller account is awaiting approval. You can prepare products as drafts now — they go live once approved."}
          </p>
        </div>
      )}

      <ApprovedDashboard approved={profile.status === "approved"} />
      <SellerProfileForm profile={profile} />
    </div>
  );
}

function ApprovedDashboard({ approved }: { approved: boolean }) {
  const dash = useSellerDashboard(approved);
  if (!approved) return null;
  if (dash.isLoading) return <Skeleton />;
  if (dash.isError || !dash.data) return null;
  const d = dash.data;

  // `value` is shown; `exact` is the unrounded figure kept on the title so a
  // compacted number is never the only version the seller can see.
  const kpis = [
    {
      label: "Revenue",
      value: formatCompactINR(d.revenue),
      exact: formatINR(d.revenue),
      icon: IndianRupee,
    },
    {
      label: "Active products",
      value: `${d.activeProducts}/${d.totalProducts}`,
      exact: `${d.activeProducts} of ${d.totalProducts} products live`,
      icon: Boxes,
    },
    {
      label: "Pending orders",
      value: String(d.pendingOrders),
      exact: String(d.pendingOrders),
      icon: ShoppingBag,
    },
    {
      label: "Inventory value",
      value: formatCompactINR(d.inventoryValue),
      exact: formatINR(d.inventoryValue),
      icon: Package,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <CheckCircle2 className="size-5 text-success" />
          <h1 className="font-display text-2xl font-bold">Seller dashboard</h1>
        </div>
        <Button asChild variant="aurora">
          <Link href="/seller/orders">Review orders</Link>
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {kpis.map((k) => {
          const Icon = k.icon;
          return (
            // min-w-0 so the grid track can shrink below the tile's own content
            // width; truncate so an unusually long figure ends in an ellipsis
            // rather than spilling over the tile's border.
            <div key={k.label} className="min-w-0 rounded-2xl border border-border bg-card/40 p-5">
              <span className="grid size-9 place-items-center rounded-xl bg-primary/15 text-primary [&_svg]:size-4">
                <Icon />
              </span>
              <p
                title={k.exact}
                className="mt-3 truncate font-display text-xl font-bold tabular-nums sm:text-2xl"
              >
                {k.value}
              </p>
              <p className="truncate text-sm text-muted-foreground" title={k.label}>
                {k.label}
              </p>
            </div>
          );
        })}
      </div>

      {/*
        min-w-0 on the grid items is what keeps this on a phone.

        A grid item defaults to `min-width: auto`, so its track cannot shrink
        below the item's min-content width. The product rows below truncate, and
        `truncate` implies `white-space: nowrap` — which makes the row's
        min-content the *full* untruncated title. The single mobile column was
        sizing itself to the longest product name and pushing the card 189px off
        the right of a 390px screen.
      */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="min-w-0 rounded-2xl border border-border bg-card/40 p-5">
          <h2 className="mb-3 font-display text-lg font-bold">Top products</h2>
          <div className="space-y-3">
            {d.topProducts.length === 0 && (
              <p className="text-sm text-muted-foreground">No products yet.</p>
            )}
            {d.topProducts.map((p) => (
              <div key={p.id} className="flex items-center justify-between gap-3">
                <span className="relative size-8 shrink-0 overflow-hidden rounded-lg bg-secondary">
                  <ProductImage
                    src={p.image ?? undefined}
                    alt={p.title}
                    emoji={p.emoji}
                    gradient="bg-secondary"
                    emojiClass="text-base"
                    sizes="32px"
                  />
                </span>
                <p className="min-w-0 flex-1 truncate text-sm font-medium">{p.title}</p>
                <span className="text-sm font-semibold">{formatINR(p.price)}</span>
                <Badge variant="outline">{p.ratingCount} ratings</Badge>
              </div>
            ))}
          </div>
          {d.lowStock > 0 && (
            <p className="mt-4 flex items-center gap-1.5 text-sm text-warning">
              <AlertTriangle className="size-4" /> {d.lowStock} product(s) low on stock
            </p>
          )}
        </div>

        <div className="min-w-0 rounded-2xl border border-border bg-card/40 p-5">
          <h2 className="mb-3 flex items-center gap-2 font-display text-lg font-bold">
            <Lightbulb className="size-5 text-primary" /> Insights
          </h2>
          <ul className="space-y-2">
            {d.insights.length === 0 && (
              <li className="text-sm text-muted-foreground">No insights yet.</li>
            )}
            {d.insights.map((s) => (
              <li key={s} className="flex gap-2 text-sm text-muted-foreground">
                <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-primary" />
                {s}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

function Panel({
  icon,
  title,
  body,
  cta,
}: {
  icon: React.ReactNode;
  title: string;
  body: string;
  cta?: { href: string; label: string };
}) {
  return (
    <div className="rounded-2xl border border-border bg-card/40 p-8 text-center">
      <span className="bg-aurora mx-auto grid size-14 place-items-center rounded-2xl text-white">
        {icon}
      </span>
      <h1 className="mt-5 font-display text-2xl font-bold">{title}</h1>
      <p className="mx-auto mt-2 max-w-md text-muted-foreground">{body}</p>
      {cta && (
        <Button asChild variant="aurora" className="mt-6">
          <Link href={cta.href}>{cta.label}</Link>
        </Button>
      )}
    </div>
  );
}

function Skeleton() {
  return (
    <div className="space-y-4">
      <div className="h-24 animate-pulse rounded-2xl border border-border bg-card/40" />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-28 animate-pulse rounded-2xl border border-border bg-card/40" />
        ))}
      </div>
    </div>
  );
}

// re-exported for callers that just need the profile type guard
export { isSellerProfile };
