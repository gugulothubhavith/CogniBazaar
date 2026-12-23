"use client";

import { ArrowRight, Heart, Loader2, MapPin, Package } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { OrderTracker } from "@/components/account/order-tracker";
import { WishCount } from "@/components/account/wish-count";
import { ProductImage } from "@/components/product/product-image";
import { Badge } from "@/components/ui/badge";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { ORDER_STAGES, type OrderStatus } from "@/lib/data/account";
import { formatINR } from "@/lib/utils";

type ApiOrder = {
  id: string;
  total: number;
  status: string;
  trackingId: string | null;
  courier: string | null;
  createdAt: string;
  items: { id: string; title: string; emoji: string; image: string | null }[];
};

const STAGE_KEYS = ORDER_STAGES.map((s) => s.key) as string[];

export default function AccountDashboard() {
  const { user, isAuthed, ready } = useAuth();
  const [orders, setOrders] = useState<ApiOrder[] | null>(null);
  const [addressCount, setAddressCount] = useState<number | null>(null);

  useEffect(() => {
    if (!ready || !isAuthed) return;
    apiFetch<ApiOrder[]>("/api/orders")
      .then(setOrders)
      .catch(() => setOrders([]));
    apiFetch<{ id: string }[]>("/api/addresses")
      .then((a) => setAddressCount(a.length))
      .catch(() => setAddressCount(0));
  }, [ready, isAuthed]);

  if (!ready || (isAuthed && orders === null)) {
    return (
      <div className="grid min-h-[40vh] place-items-center">
        <Loader2 className="size-6 animate-spin text-muted-foreground" />
      </div>
    );
  }
  if (!isAuthed) {
    return (
      <p className="text-muted-foreground">
        <Link href="/login" className="text-primary underline">
          Sign in
        </Link>{" "}
        to see your account.
      </p>
    );
  }

  const firstName = user?.name?.split(" ")[0] ?? "there";
  const activeOrder = (orders ?? []).find(
    (o) => o.status !== "delivered" && o.status !== "cancelled",
  );
  const recent = (orders ?? []).slice(0, 3);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-3xl font-bold">Hi, {firstName} 👋</h1>
        <p className="mt-1 text-muted-foreground">Here's what's happening with your account.</p>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
        <StatCard
          icon={<Package />}
          label="Total orders"
          value={String(orders?.length ?? 0)}
          href="/account/orders"
        />
        <StatCard icon={<Heart />} label="Wishlist" value={<WishCount />} href="/account/wishlist" />
        <StatCard
          icon={<MapPin />}
          label="Addresses"
          value={String(addressCount ?? 0)}
          href="/account/addresses"
        />
      </div>

      {activeOrder && (
        <div className="rounded-2xl border border-border bg-card/40 p-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <p className="text-sm text-muted-foreground">
                Active order · {activeOrder.id.slice(0, 12)}
              </p>
              <p className="font-semibold">
                {activeOrder.trackingId ? `Tracking ${activeOrder.trackingId}` : "Being prepared"}
              </p>
            </div>
            {activeOrder.courier && <Badge variant="accent">{activeOrder.courier}</Badge>}
          </div>
          {STAGE_KEYS.includes(activeOrder.status) && (
            <OrderTracker status={activeOrder.status as OrderStatus} />
          )}
        </div>
      )}

      <div>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-display text-xl font-bold">Recent orders</h2>
          <Link
            href="/account/orders"
            className="inline-flex items-center gap-1 text-sm text-primary hover:underline"
          >
            View all <ArrowRight className="size-4" />
          </Link>
        </div>
        {recent.length === 0 ? (
          <p className="text-muted-foreground">
            No orders yet —{" "}
            <Link href="/categories" className="text-primary underline">
              start shopping
            </Link>
            .
          </p>
        ) : (
          <div className="space-y-3">
            {recent.map((o) => (
              <Link
                key={o.id}
                href="/account/orders"
                className="flex items-center gap-4 rounded-2xl border border-border bg-card/40 p-4 transition hover:border-primary/40"
              >
                <div className="flex -space-x-3">
                  {o.items.slice(0, 3).map((it) => (
                    <span
                      key={it.id}
                      className="relative size-11 overflow-hidden rounded-full border-2 border-background bg-secondary"
                    >
                      <ProductImage
                        src={it.image ?? undefined}
                        alt={it.title}
                        emoji={it.emoji}
                        gradient="bg-secondary"
                        emojiClass="text-xl"
                        sizes="44px"
                      />
                    </span>
                  ))}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">
                    {o.items.map((i) => i.title).join(", ")}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {o.id.slice(0, 12)} ·{" "}
                    {new Date(o.createdAt).toLocaleDateString("en-IN", {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    })}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-display font-bold">{formatINR(o.total)}</p>
                  <Badge
                    variant={
                      o.status === "delivered"
                        ? "success"
                        : o.status === "cancelled"
                          ? "destructive"
                          : "default"
                    }
                  >
                    {o.status === "delivered"
                      ? "Delivered"
                      : o.status === "cancelled"
                        ? "Cancelled"
                        : "In progress"}
                  </Badge>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function StatCard({
  icon,
  label,
  value,
  href,
}: {
  icon: React.ReactNode;
  label: string;
  value: React.ReactNode;
  href: string;
}) {
  return (
    // min-w-0 lets the grid track shrink below the tile's content width, and
    // truncate stops a long figure spilling over the tile border on a phone —
    // these sit two-up at 390px, which leaves about 122px for the number.
    <Link
      href={href}
      className="min-w-0 rounded-2xl border border-border bg-card/40 p-5 transition hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-glow"
    >
      <span className="grid size-10 place-items-center rounded-xl bg-primary/15 text-primary [&_svg]:size-5">
        {icon}
      </span>
      <p className="mt-3 truncate font-display text-xl font-bold tabular-nums sm:text-2xl">
        {value}
      </p>
      <p className="truncate text-sm text-muted-foreground" title={label}>
        {label}
      </p>
    </Link>
  );
}
