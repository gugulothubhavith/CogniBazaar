"use client";

import { ProductImage } from "@/components/product/product-image";
import { Loader2, MessageSquareWarning, Package, ShieldAlert, ShoppingBag, Store } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ComplaintDialog } from "@/components/support/complaint-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth";

/**
 * One place to raise a complaint about anything, and to follow every one raised.
 *
 * The entry points existed but were scattered — a product complaint on the
 * product page, a seller complaint inside an order, a platform complaint buried
 * on the contact page. Someone who wanted to complain had to already know which
 * page to be on, which is the wrong way round: they know what went wrong, not
 * which of our screens owns it.
 */

type MyComplaint = {
  id: string;
  subject: string;
  message: string;
  category: string;
  priority: string;
  status: string;
  scope?: string;
  target?: string;
  response?: string | null;
  sellerResponse?: string | null;
  /** `image` is the lead photo the API resolves; emoji is the fallback tile. */
  product?: { id: string; title: string; emoji: string; image: string | null } | null;
  orderId?: string | null;
  createdAt: string;
};

const STATUS_TONE: Record<string, "accent" | "success" | "destructive" | "default"> = {
  open: "accent",
  in_progress: "accent",
  resolved: "success",
  closed: "default",
};

const SCOPE_ICON: Record<string, typeof Package> = {
  product: Package,
  order: ShoppingBag,
  seller: Store,
  platform: ShieldAlert,
};

export default function ComplaintsPage() {
  const { isAuthed, ready } = useAuth();
  const [rows, setRows] = useState<MyComplaint[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!ready) return;
    if (!isAuthed) {
      setRows([]);
      return;
    }
    apiFetch<MyComplaint[]>("/api/support/complaints/mine")
      .then(setRows)
      .catch((e) => setError(e instanceof Error ? e.message : "Could not load your complaints"));
  }, [ready, isAuthed]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="inline-flex items-center gap-2 font-display text-3xl font-bold">
          <MessageSquareWarning className="size-7 text-primary" /> Complaints
        </h1>
        <p className="mt-1 text-muted-foreground">
          Raise a problem with an item, an order, a seller, or CogniBazaar itself — and follow what
          happens next.
        </p>
      </div>

      {/* Routed by what went wrong, not by which page you happen to be on. */}
      <div className="grid gap-3 sm:grid-cols-2">
        <RaiseCard
          icon={Package}
          title="A product I bought"
          body="Faulty, damaged, or not what was described. Open the item from your orders — we attach it automatically so the seller knows exactly which one."
          action={
            <Button asChild variant="secondary" size="sm">
              <Link href="/account/orders">Go to orders</Link>
            </Button>
          }
        />
        <RaiseCard
          icon={ShoppingBag}
          title="An order"
          body="Late, incomplete, or something went wrong with delivery or payment."
          action={
            <ComplaintDialog
              scope="order"
              defaultTarget="admin"
              trigger={
                <Button variant="secondary" size="sm">
                  Raise about an order
                </Button>
              }
            />
          }
        />
        <RaiseCard
          icon={Store}
          title="A seller"
          body="Conduct, communication, or a seller who has not resolved something you raised with them."
          action={
            <ComplaintDialog
              scope="seller"
              defaultTarget="admin"
              trigger={
                <Button variant="secondary" size="sm">
                  Raise about a seller
                </Button>
              }
            />
          }
        />
        <RaiseCard
          icon={ShieldAlert}
          title="CogniBazaar itself"
          body="Checkout, search, your account — anything that is our software rather than a seller. This can only be answered by us, so it never goes to a merchant."
          action={
            <ComplaintDialog
              scope="platform"
              trigger={
                <Button variant="secondary" size="sm">
                  Raise with CogniBazaar
                </Button>
              }
            />
          }
        />
      </div>

      <div>
        <h2 className="mb-3 font-display text-xl font-bold">Your complaints</h2>

        {error && <p className="text-sm text-destructive">{error}</p>}

        {!ready || (isAuthed && rows === null) ? (
          <div className="flex items-center gap-2 rounded-2xl border border-border bg-card/40 p-5 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" /> Loading…
          </div>
        ) : !isAuthed ? (
          <div className="rounded-2xl border border-dashed border-border bg-card/30 p-8 text-center text-muted-foreground">
            Sign in to see the complaints you have raised.
          </div>
        ) : rows?.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-card/30 p-8 text-center text-muted-foreground">
            Nothing raised yet.
          </div>
        ) : (
          <div className="space-y-3">
            {rows?.map((c) => {
              const Icon = SCOPE_ICON[c.scope ?? ""] ?? MessageSquareWarning;
              const reply = c.response || c.sellerResponse;
              return (
                <div key={c.id} className="rounded-2xl border border-border bg-card/40 p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex min-w-0 flex-1 items-start gap-2">
                      <Icon className="mt-0.5 size-4 shrink-0 text-primary" />
                      <div className="min-w-0">
                        <p className="truncate font-medium">{c.subject}</p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {c.scope && c.scope !== "general" ? `${c.scope} · ` : ""}
                          {c.category} ·{" "}
                          {c.target === "seller" ? "with the seller" : "with CogniBazaar"} ·{" "}
                          {new Date(c.createdAt).toLocaleDateString("en-IN", {
                            day: "numeric",
                            month: "short",
                          })}
                        </p>
                      </div>
                    </div>
                    <Badge variant={STATUS_TONE[c.status] ?? "default"}>
                      {c.status.replace(/_/g, " ")}
                    </Badge>
                  </div>

                  {c.product && (
                    <p className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground">
                      <span className="relative size-5 shrink-0 overflow-hidden rounded bg-secondary">
                        <ProductImage
                          src={c.product.image ?? undefined}
                          alt={c.product.title}
                          emoji={c.product.emoji}
                          gradient="bg-secondary"
                          emojiClass="text-[10px]"
                          sizes="20px"
                        />
                      </span>
                      <span className="truncate">{c.product.title}</span>
                    </p>
                  )}

                  <p className="mt-2 line-clamp-2 text-sm text-muted-foreground">{c.message}</p>

                  {reply && (
                    <p className="mt-2 rounded-xl border border-border bg-secondary/30 px-3 py-2 text-sm">
                      <span className="font-medium">Reply: </span>
                      {reply}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

function RaiseCard({
  icon: Icon,
  title,
  body,
  action,
}: {
  icon: typeof Package;
  title: string;
  body: string;
  action: React.ReactNode;
}) {
  return (
    <div className="flex flex-col rounded-2xl border border-border bg-card/40 p-4">
      <span className="grid size-9 place-items-center rounded-xl bg-primary/15 text-primary">
        <Icon className="size-4" />
      </span>
      <p className="mt-3 font-semibold">{title}</p>
      <p className="mt-1 flex-1 text-sm text-muted-foreground">{body}</p>
      <div className="mt-3">{action}</div>
    </div>
  );
}
