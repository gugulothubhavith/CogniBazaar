import { PageHeader, QueryState } from "@/components/page";
import { ImageInput } from "@/components/ui/image-input";
import { ConfirmBar, Modal } from "@/components/ui/modal";
import {
  Badge,
  Button,
  Card,
  Field,
  Input,
  Select,
  Spinner,
  StatePanel,
  Switch,
  Textarea,
} from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { ApiError, api } from "@/lib/api";
import { formatDate } from "@/lib/cn";
import type { SellerAdmin } from "@/lib/types";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Ban,
  CheckCircle2,
  MessagesSquare,
  Package,
  Send,
  ShieldCheck,
  ShoppingBag,
  Star,
  Store,
  XCircle,
} from "lucide-react";
import { type ReactNode, useState } from "react";

type StatusFilter = "all" | "pending" | "approved" | "rejected" | "suspended";

const STATUS_FILTERS: { value: StatusFilter; label: string }[] = [
  { value: "all", label: "All sellers" },
  { value: "pending", label: "Pending approval" },
  { value: "approved", label: "Approved" },
  { value: "rejected", label: "Rejected" },
  { value: "suspended", label: "Suspended" },
];

const TIERS = ["bronze", "silver", "gold", "platinum"] as const;
const STATUSES = ["pending", "approved", "rejected", "suspended"] as const;

type Tone = "default" | "primary" | "accent" | "success" | "warning" | "destructive" | "muted";
const statusTone = (status: string): Tone => {
  if (status === "approved") return "success";
  if (status === "pending") return "warning";
  if (status === "rejected") return "destructive";
  if (status === "suspended") return "muted";
  return "default";
};
const tierTone = (tier: string): Tone => {
  if (tier === "platinum") return "primary";
  if (tier === "gold") return "warning";
  if (tier === "silver") return "accent";
  return "muted";
};

const inr = (n: number): string => `₹${Math.round(n).toLocaleString("en-IN")}`;
const titleCase = (s: string): string => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);

function SellerLogo({ seller, className }: { seller: SellerAdmin; className?: string }) {
  if (seller.logo) {
    return (
      // biome-ignore lint/a11y/useAltText: decorative seller logo thumbnail
      <img
        src={seller.logo}
        alt=""
        className={`shrink-0 rounded-2xl object-cover ${className ?? "size-12"}`}
      />
    );
  }
  return (
    <span
      className={`grid shrink-0 place-items-center rounded-2xl bg-aurora font-display font-bold text-white ${className ?? "size-12 text-base"}`}
    >
      {seller.name.charAt(0).toUpperCase()}
    </span>
  );
}

export function SellersPage() {
  const qc = useQueryClient();
  const toast = useToast();

  const [filter, setFilter] = useState<StatusFilter>("all");
  const [managing, setManaging] = useState<SellerAdmin | null>(null);
  const [rejecting, setRejecting] = useState<SellerAdmin | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [suspending, setSuspending] = useState<SellerAdmin | null>(null);
  const [suspendReason, setSuspendReason] = useState("");
  const [suspendDays, setSuspendDays] = useState("0");

  const sellersQ = useQuery({
    queryKey: ["sellers", filter],
    queryFn: () => api.sellersAdmin(filter === "all" ? undefined : filter),
  });
  const pendingQ = useQuery({
    queryKey: ["sellers-pending"],
    queryFn: () => api.pendingSellersCount(),
  });
  const globalChatQ = useQuery({
    queryKey: ["seller-chat-global"],
    queryFn: () => api.getGlobalChat(),
  });

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["sellers"] });
    qc.invalidateQueries({ queryKey: ["sellers-pending"] });
  };
  const onError = (e: unknown) =>
    toast.error(e instanceof ApiError ? e.message : "Something went wrong. Are you signed in as admin?");

  const globalChatMut = useMutation({
    mutationFn: (enabled: boolean) => api.setGlobalChat(enabled),
    onSuccess: (d) => {
      toast.success(d.enabled ? "All sellers can now reply." : "Seller replies disabled globally.");
      qc.invalidateQueries({ queryKey: ["seller-chat-global"] });
    },
    onError,
  });

  const statusMut = useMutation({
    mutationFn: ({
      id,
      status,
      reason,
      suspendDays: days,
    }: {
      id: string;
      status: string;
      reason?: string;
      suspendDays?: number;
    }) => api.setSellerStatus(id, status, { reason, suspendDays: days }),
    onSuccess: (_d, vars) => {
      toast.success(`Seller ${vars.status}.`);
      setRejecting(null);
      setRejectReason("");
      setSuspending(null);
      setSuspendReason("");
      setSuspendDays("0");
      invalidate();
    },
    onError,
  });

  const sellers = sellersQ.data ?? [];
  const pending = pendingQ.data?.pending ?? 0;

  const setStatus = (id: string, status: string, reason?: string) =>
    statusMut.mutate({ id, status, reason });

  return (
    <div>
      <PageHeader
        title="Sellers"
        description="Unified seller & retailer management. Sellers register on the storefront, you approve them, then their products go live."
        actions={
          <div className="flex items-center gap-3">
            <label className="flex items-center gap-2 rounded-xl border border-border bg-card/40 px-3 py-1.5 text-xs font-semibold">
              <MessagesSquare className="size-4 text-muted-foreground" />
              <span className="hidden sm:inline">Let all sellers reply</span>
              <Switch
                checked={globalChatQ.data?.enabled ?? false}
                onChange={(v) => globalChatMut.mutate(v)}
              />
            </label>
            {pending > 0 ? (
              <Badge tone="warning">{pending} pending approval</Badge>
            ) : (
              <Badge tone="success">All caught up</Badge>
            )}
          </div>
        }
      />

      <div className="mb-4 sm:max-w-xs">
        <Field label="Filter by status">
          <Select value={filter} onChange={(e) => setFilter(e.target.value as StatusFilter)}>
            {STATUS_FILTERS.map((f) => (
              <option key={f.value} value={f.value}>
                {f.label}
              </option>
            ))}
          </Select>
        </Field>
      </div>

      <QueryState isLoading={sellersQ.isLoading} error={sellersQ.error}>
        {sellers.length === 0 ? (
          <StatePanel title="No sellers here yet" icon={<Store />}>
            {filter === "pending"
              ? "No sellers are waiting for approval right now."
              : "Sellers who register on the storefront will appear here for review."}
          </StatePanel>
        ) : (
          <div className="space-y-2.5">
            {sellers.map((s) => (
              <Card key={s.id} className="flex flex-wrap items-center gap-4 p-4">
                <SellerLogo seller={s} />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-display font-bold leading-tight">{s.name}</p>
                    <p className="font-mono text-xs text-muted-foreground">@{s.slug}</p>
                    <Badge tone={statusTone(s.status)}>{titleCase(s.status)}</Badge>
                    <Badge tone={tierTone(s.tier)}>{titleCase(s.tier)}</Badge>
                    <Badge tone="warning">
                      <Star className="size-3" /> {s.rating.toFixed(1)}
                    </Badge>
                  </div>
                  <p className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-sm text-muted-foreground">
                    <span className="capitalize">{s.categorySlug.replace(/-/g, " ")}</span>
                    <span>{s._count?.products ?? 0} products</span>
                    <span>{s._count?.orders ?? 0} orders</span>
                    {s.region && <span>{s.region}</span>}
                    <span className="font-mono">{s.gstin ?? "GSTIN —"}</span>
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {s.status === "pending" && (
                    <>
                      <Button
                        variant="aurora"
                        size="sm"
                        onClick={() => setStatus(s.id, "approved")}
                        loading={statusMut.isPending && statusMut.variables?.id === s.id}
                      >
                        <CheckCircle2 /> Approve
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        className="text-destructive"
                        onClick={() => {
                          setRejectReason("");
                          setRejecting(s);
                        }}
                      >
                        <XCircle /> Reject
                      </Button>
                    </>
                  )}
                  {s.status === "approved" && (
                    <Button
                      variant="outline"
                      size="sm"
                      className="text-destructive"
                      onClick={() => {
                        setSuspendReason("");
                        setSuspendDays("0");
                        setSuspending(s);
                      }}
                    >
                      <Ban /> Suspend
                    </Button>
                  )}
                  {(s.status === "suspended" || s.status === "rejected") && (
                    <Button variant="outline" size="sm" onClick={() => setStatus(s.id, "approved")}>
                      <ShieldCheck /> Re-approve
                    </Button>
                  )}
                  <Button variant="secondary" size="sm" onClick={() => setManaging(s)}>
                    Manage
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        )}
      </QueryState>

      {/* Reject modal */}
      <Modal
        open={!!rejecting}
        onClose={() => setRejecting(null)}
        title="Reject seller?"
        description={rejecting?.name}
      >
        <Field label="Reason" hint="Shown to the seller so they can fix and re-apply">
          <Input
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            placeholder="Incomplete GST / KYC details…"
          />
        </Field>
        <ConfirmBar
          destructive
          confirmLabel="Reject seller"
          loading={statusMut.isPending}
          onCancel={() => setRejecting(null)}
          onConfirm={() => rejecting && setStatus(rejecting.id, "rejected", rejectReason || undefined)}
        />
      </Modal>

      {/* Suspend modal — reason + period (0 = permanent / full time) */}
      <Modal
        open={!!suspending}
        onClose={() => setSuspending(null)}
        title="Suspend seller?"
        description={suspending?.name}
      >
        <div className="space-y-4">
          <Field label="Suspension period">
            <Select value={suspendDays} onChange={(e) => setSuspendDays(e.target.value)}>
              <option value="0">Permanent (full time)</option>
              <option value="1">1 day</option>
              <option value="3">3 days</option>
              <option value="7">7 days</option>
              <option value="14">14 days</option>
              <option value="30">30 days</option>
              <option value="90">90 days</option>
            </Select>
          </Field>
          <Field label="Reason" hint="Shown to the seller in their portal">
            <Input
              value={suspendReason}
              onChange={(e) => setSuspendReason(e.target.value)}
              placeholder="Policy violation / pending verification…"
            />
          </Field>
          <ConfirmBar
            destructive
            confirmLabel="Suspend seller"
            loading={statusMut.isPending}
            onCancel={() => setSuspending(null)}
            onConfirm={() =>
              suspending &&
              statusMut.mutate({
                id: suspending.id,
                status: "suspended",
                reason: suspendReason || undefined,
                suspendDays: Number(suspendDays) || 0,
              })
            }
          />
        </div>
      </Modal>

      {/* Manage modal */}
      <ManageModal seller={managing} onClose={() => setManaging(null)} />
    </div>
  );
}

// ── Manage modal (Profile / Dashboard / Products tabs) ──

type Tab = "profile" | "dashboard" | "products" | "messages";
const TABS: { value: Tab; label: string }[] = [
  { value: "profile", label: "Profile" },
  { value: "dashboard", label: "Dashboard" },
  { value: "products", label: "Products" },
  { value: "messages", label: "Messages" },
];

function ManageModal({ seller, onClose }: { seller: SellerAdmin | null; onClose: () => void }) {
  const [tab, setTab] = useState<Tab>("profile");

  return (
    <Modal
      open={!!seller}
      onClose={onClose}
      title={seller ? seller.name : "Manage seller"}
      description={seller ? `@${seller.slug} · ${titleCase(seller.status)}` : undefined}
      className="max-w-3xl"
    >
      {seller && (
        <div className="space-y-5">
          <div className="flex gap-1 rounded-xl border border-border bg-background/40 p-1">
            {TABS.map((t) => (
              <button
                key={t.value}
                type="button"
                onClick={() => setTab(t.value)}
                className={`flex-1 rounded-lg px-3 py-1.5 text-sm font-semibold transition-colors ${
                  tab === t.value ? "bg-secondary text-foreground" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {tab === "profile" && <ProfileTab seller={seller} />}
          {tab === "dashboard" && <DashboardTab sellerId={seller.id} />}
          {tab === "products" && <ProductsTab seller={seller} />}
          {tab === "messages" && <MessagesTab seller={seller} />}
        </div>
      )}
    </Modal>
  );
}

function ReadRow({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3 border-b border-border/60 py-1.5 last:border-0">
      <span className="text-xs font-semibold text-muted-foreground">{label}</span>
      <span className="min-w-0 max-w-[60%] truncate text-right text-sm font-medium">{value || "—"}</span>
    </div>
  );
}

function ProfileTab({ seller }: { seller: SellerAdmin }) {
  const qc = useQueryClient();
  const toast = useToast();
  const [form, setForm] = useState<Partial<SellerAdmin>>({
    name: seller.name,
    status: seller.status,
    tier: seller.tier,
    commissionPct: seller.commissionPct,
    categorySlug: seller.categorySlug,
    rating: seller.rating,
    logo: seller.logo ?? "",
    banner: seller.banner ?? "",
  });

  const saveMut = useMutation({
    mutationFn: (body: Partial<SellerAdmin>) => api.updateSellerAdmin(seller.id, body),
    onSuccess: () => {
      toast.success("Seller updated.");
      qc.invalidateQueries({ queryKey: ["sellers"] });
      qc.invalidateQueries({ queryKey: ["sellers-pending"] });
    },
    onError: (e: unknown) =>
      toast.error(e instanceof ApiError ? e.message : "Couldn't save changes."),
  });

  return (
    <div className="space-y-5">
      {/* Registration details (read-mostly) */}
      <div>
        <h3 className="mb-2 font-display text-sm font-bold">Registration details</h3>
        <div className="grid gap-x-6 sm:grid-cols-2">
          <ReadRow label="Email" value={seller.email} />
          <ReadRow label="Phone" value={seller.phone} />
          <ReadRow label="GSTIN" value={seller.gstin} />
          <ReadRow label="PAN" value={seller.pan} />
          <ReadRow label="Website" value={seller.website} />
          <ReadRow label="Region" value={seller.region} />
          <ReadRow label="Address" value={seller.addressLine} />
          <ReadRow label="City" value={seller.city} />
          <ReadRow label="State" value={seller.state} />
          <ReadRow label="Pincode" value={seller.pincode} />
          <ReadRow label="Bank" value={seller.bankName} />
          <ReadRow label="Account" value={seller.bankAccount} />
          <ReadRow label="IFSC" value={seller.ifsc} />
          <ReadRow label="Joined" value={seller.createdAt ? formatDate(seller.createdAt) : "—"} />
        </div>
        {seller.description && (
          <p className="mt-3 rounded-xl border border-border bg-background/40 p-3 text-sm text-muted-foreground">
            {seller.description}
          </p>
        )}
        {seller.rejectReason && (
          <p className="mt-3 rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
            Rejected: {seller.rejectReason}
          </p>
        )}
        {seller.status === "suspended" && (
          <p className="mt-3 rounded-xl border border-warning/40 bg-warning/10 p-3 text-sm text-warning">
            Suspended{" "}
            {seller.suspendedUntil
              ? `until ${formatDate(seller.suspendedUntil)}`
              : "permanently (full time)"}
            {seller.suspendReason ? ` — ${seller.suspendReason}` : ""}
          </p>
        )}
      </div>

      {/* Admin-editable form */}
      <div>
        <h3 className="mb-2 font-display text-sm font-bold">Admin settings</h3>
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Field label="Name">
              <Input
                value={form.name ?? ""}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </Field>
            <Field label="Status">
              <Select
                value={form.status ?? seller.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
              >
                {STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {titleCase(s)}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Tier">
              <Select
                value={form.tier ?? seller.tier}
                onChange={(e) => setForm({ ...form, tier: e.target.value })}
              >
                {TIERS.map((t) => (
                  <option key={t} value={t}>
                    {titleCase(t)}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Commission (%)">
              <Input
                type="number"
                value={String(form.commissionPct ?? 0)}
                onChange={(e) => setForm({ ...form, commissionPct: Number(e.target.value) || 0 })}
              />
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Category slug">
              <Input
                value={form.categorySlug ?? ""}
                onChange={(e) => setForm({ ...form, categorySlug: e.target.value })}
                placeholder="electronics"
              />
            </Field>
            <Field label="Rating">
              <Input
                type="number"
                value={String(form.rating ?? 0)}
                onChange={(e) => setForm({ ...form, rating: Number(e.target.value) || 0 })}
              />
            </Field>
          </div>
          <Field label="Logo">
            <ImageInput value={form.logo} onChange={(url) => setForm({ ...form, logo: url })} />
          </Field>
          <Field label="Banner">
            <ImageInput value={form.banner} onChange={(url) => setForm({ ...form, banner: url })} />
          </Field>

          <div className="flex justify-end">
            <Button
              variant="aurora"
              loading={saveMut.isPending}
              onClick={() => saveMut.mutate(form)}
            >
              Save changes
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

function StatTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-border bg-background/40 px-3 py-3">
      <p className="text-xs font-semibold text-muted-foreground">{label}</p>
      <p className="mt-0.5 font-display text-lg font-bold tracking-tight">{value}</p>
    </div>
  );
}

function DashboardTab({ sellerId }: { sellerId: string }) {
  const dashQ = useQuery({
    queryKey: ["seller-dashboard", sellerId],
    queryFn: () => api.sellerDashboard(sellerId),
  });

  if (dashQ.isLoading) {
    return (
      <div className="grid place-items-center py-12">
        <Spinner />
      </div>
    );
  }
  if (dashQ.error || !dashQ.data) {
    return (
      <StatePanel title="Couldn't load dashboard" icon={<Package />}>
        The seller dashboard is unavailable right now.
      </StatePanel>
    );
  }
  const d = dashQ.data;

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatTile label="Revenue" value={inr(d.revenue)} />
        <StatTile label="Inventory value" value={inr(d.inventoryValue)} />
        <StatTile label="Avg price" value={inr(d.avgPrice)} />
        <StatTile label="Total products" value={d.totalProducts.toLocaleString("en-IN")} />
        <StatTile label="Active products" value={d.activeProducts.toLocaleString("en-IN")} />
        <StatTile label="Low stock" value={d.lowStock.toLocaleString("en-IN")} />
        <StatTile label="Pending orders" value={d.pendingOrders.toLocaleString("en-IN")} />
        <StatTile label="Total orders" value={d.totalOrders.toLocaleString("en-IN")} />
      </div>

      {d.insights.length > 0 && (
        <div>
          <h3 className="mb-2 font-display text-sm font-bold">AI insights</h3>
          <ul className="space-y-1.5">
            {d.insights.map((insight) => (
              <li key={insight} className="flex gap-2 text-sm text-muted-foreground">
                <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-accent" />
                <span>{insight}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {d.topProducts.length > 0 && (
        <div>
          <h3 className="mb-2 font-display text-sm font-bold">Top products</h3>
          <Card className="divide-y divide-border">
            {d.topProducts.map((p) => (
              <div key={p.id} className="flex items-center gap-3 p-3">
                <ShoppingBag className="size-4 shrink-0 text-muted-foreground" />
                <p className="min-w-0 flex-1 truncate text-sm font-medium">{p.title}</p>
                <span className="shrink-0 text-xs text-muted-foreground">{p.ratingCount} ratings</span>
                <span className="shrink-0 text-sm font-semibold">{inr(p.price)}</span>
              </div>
            ))}
          </Card>
        </div>
      )}
    </div>
  );
}

function MessagesTab({ seller }: { seller: SellerAdmin }) {
  const qc = useQueryClient();
  const toast = useToast();
  const [draft, setDraft] = useState("");

  const messagesQ = useQuery({
    queryKey: ["seller-messages", seller.id],
    queryFn: () => api.sellerMessages(seller.id),
  });
  const invalidate = () => qc.invalidateQueries({ queryKey: ["seller-messages", seller.id] });
  const onError = (e: unknown) =>
    toast.error(e instanceof ApiError ? e.message : "Couldn't send.");

  const sendMut = useMutation({
    mutationFn: (kind: "message" | "notice") => api.sendSellerMessage(seller.id, draft.trim(), kind),
    onSuccess: () => {
      setDraft("");
      invalidate();
    },
    onError,
  });
  const chatMut = useMutation({
    mutationFn: (enabled: boolean) => api.setSellerChat(seller.id, enabled),
    onSuccess: (_d, enabled) => {
      toast.success(enabled ? "Seller can now reply." : "Seller replies turned off.");
      qc.invalidateQueries({ queryKey: ["sellers"] });
    },
    onError,
  });

  const messages = messagesQ.data ?? [];
  const canSend = draft.trim().length > 0 && !sendMut.isPending;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between rounded-xl border border-border bg-background/40 px-3 py-2">
        <div>
          <p className="text-sm font-semibold">Allow this seller to reply</p>
          <p className="text-xs text-muted-foreground">
            You can always message them. Replies are off unless enabled here or globally.
          </p>
        </div>
        <Switch
          checked={seller.chatEnabled ?? false}
          onChange={(v) => chatMut.mutate(v)}
        />
      </div>

      <div className="max-h-64 space-y-2 overflow-auto rounded-xl border border-border bg-background/30 p-3">
        {messages.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">
            No messages yet. Send the first one below.
          </p>
        ) : (
          messages.map((m) => (
            <div
              key={m.id}
              className={`flex ${m.sender === "admin" ? "justify-end" : "justify-start"}`}
            >
              <div
                className={`max-w-[80%] rounded-2xl px-3 py-2 text-sm ${
                  m.sender === "admin"
                    ? "bg-aurora text-white"
                    : "bg-secondary text-foreground"
                }`}
              >
                {m.kind === "notice" && (
                  <span className="mb-0.5 block text-[10px] font-bold uppercase tracking-wide opacity-80">
                    Notice
                  </span>
                )}
                <p>{m.body}</p>
                <p className="mt-0.5 text-right text-[10px] opacity-70">{formatDate(m.createdAt)}</p>
              </div>
            </div>
          ))
        )}
      </div>

      <div className="space-y-2">
        <Textarea
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Write a message to the seller…"
          className="min-h-16"
        />
        <div className="flex justify-end gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={!canSend}
            onClick={() => sendMut.mutate("notice")}
          >
            <MessagesSquare /> Send notice
          </Button>
          <Button
            variant="aurora"
            size="sm"
            disabled={!canSend}
            loading={sendMut.isPending}
            onClick={() => sendMut.mutate("message")}
          >
            <Send /> Send message
          </Button>
        </div>
      </div>
    </div>
  );
}

function ProductsTab({ seller }: { seller: SellerAdmin }) {
  const productsQ = useQuery({
    queryKey: ["seller-products", seller.id],
    queryFn: () => api.sellerProductsAdmin(seller.id),
  });

  if (productsQ.isLoading) {
    return (
      <div className="grid place-items-center py-12">
        <Spinner />
      </div>
    );
  }
  const products = productsQ.data ?? [];

  return (
    <div className="space-y-3">
      <div
        className={`rounded-xl border p-3 text-sm ${
          seller.status === "approved"
            ? "border-success/40 bg-success/10 text-success"
            : "border-warning/40 bg-warning/10 text-warning"
        }`}
      >
        {seller.status === "approved"
          ? "This seller is approved — their products are live on the storefront."
          : "Products only show publicly once the seller is approved. They are hidden from shoppers until then."}
      </div>

      {products.length === 0 ? (
        <StatePanel title="No products yet" icon={<Package />}>
          This seller hasn't listed any products.
        </StatePanel>
      ) : (
        <div className="overflow-hidden rounded-xl border border-border">
          <table className="w-full text-sm">
            <thead className="bg-secondary/50 text-xs text-muted-foreground">
              <tr>
                <th className="px-3 py-2 text-left font-semibold">Product</th>
                <th className="px-3 py-2 text-right font-semibold">Price</th>
                <th className="px-3 py-2 text-right font-semibold">Stock</th>
                <th className="px-3 py-2 text-right font-semibold">Status</th>
              </tr>
            </thead>
            <tbody>
              {products.map((p) => (
                <tr key={p.id} className="border-t border-border">
                  <td className="px-3 py-2 font-medium">{p.title}</td>
                  <td className="px-3 py-2 text-right">{inr(p.price)}</td>
                  <td className="px-3 py-2 text-right">{p.stock.toLocaleString("en-IN")}</td>
                  <td className="px-3 py-2 text-right">
                    <Badge tone={p.inStock ? "success" : "muted"}>
                      {p.inStock ? "In stock" : "Out"}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
