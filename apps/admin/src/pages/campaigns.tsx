import { PageHeader, QueryState } from "@/components/page";
import { CampaignCard } from "@/components/preview/storefront-cards";
import { type FieldDef, DiffPreview } from "@/components/ui/diff-preview";
import { ImageInput } from "@/components/ui/image-input";
import { ConfirmBar, Modal } from "@/components/ui/modal";
import { Badge, Button, Card, Field, Input, Select, StatePanel, Switch, Textarea } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { ApiError, api } from "@/lib/api";
import type { Campaign, CampaignAnalytics } from "@/lib/types";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BarChart3,
  Check,
  Copy,
  Megaphone,
  Pause,
  Eye,
  Pencil,
  Play,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { type FormEvent, useState } from "react";
import { PagePreview } from "@/components/preview/page-preview";

type Opt = { value: string; label: string };

const TYPES: Opt[] = [
  { value: "hero_banner", label: "Hero banner" },
  { value: "flash_sale", label: "Flash sale" },
  { value: "festival", label: "Festival" },
  { value: "category", label: "Category" },
  { value: "sponsored_product", label: "Sponsored product" },
  { value: "brand", label: "Brand" },
  { value: "video", label: "Video" },
  { value: "seasonal", label: "Seasonal" },
  { value: "regional", label: "Regional" },
  { value: "retailer", label: "Retailer" },
];

const BANNER_TYPES: Opt[] = [
  { value: "image", label: "Image" },
  { value: "video", label: "Video" },
  { value: "banner3d", label: "3D banner" },
  { value: "ai_personalized", label: "AI personalized" },
  { value: "dynamic", label: "Dynamic" },
  { value: "countdown", label: "Countdown" },
  { value: "festival", label: "Festival" },
  { value: "collection", label: "Collection" },
];

const STATUSES: Opt[] = [
  { value: "draft", label: "Draft" },
  { value: "pending", label: "Pending" },
  { value: "approved", label: "Approved" },
  { value: "rejected", label: "Rejected" },
  { value: "scheduled", label: "Scheduled" },
  { value: "active", label: "Active" },
  { value: "paused", label: "Paused" },
  { value: "archived", label: "Archived" },
];

const PLACEMENTS: Opt[] = [
  { value: "hero", label: "Hero" },
  { value: "strip", label: "Strip" },
  { value: "category", label: "Category" },
  { value: "sidebar", label: "Sidebar" },
  { value: "popup", label: "Popup" },
];

type StatusTone = "default" | "success" | "warning" | "muted" | "accent";
function statusTone(status: string): StatusTone {
  if (status === "active") return "success";
  if (status === "paused") return "warning";
  if (status === "rejected" || status === "archived") return "muted";
  if (status === "pending") return "accent";
  return "default";
}

const labelFor = (opts: Opt[], value: string): string =>
  opts.find((o) => o.value === value)?.label ?? value;

const ctr = (clicks: number, impressions: number): number =>
  impressions > 0 ? (clicks / impressions) * 100 : 0;

// datetime-local <-> ISO helpers
const toLocalInput = (iso?: string | null): string => (iso ? iso.slice(0, 16) : "");
const toIso = (local: string): string | null => (local ? new Date(local).toISOString() : null);

type CampaignForm = Partial<Campaign>;
const empty = (): CampaignForm => ({
  name: "",
  type: "hero_banner",
  bannerType: "image",
  status: "draft",
  headline: "",
  subheadline: "",
  image: "",
  videoUrl: "",
  ctaLabel: "",
  ctaHref: "",
  gradient: "from-violet-500 to-fuchsia-500",
  placement: "hero",
  priority: 0,
  regions: "",
  segments: "",
  categories: "",
  devices: "",
  productIds: "",
  budget: 0,
  abEnabled: false,
});

const CAMPAIGN_FIELDS: FieldDef<CampaignForm>[] = [
  { key: "name", label: "Name" },
  { key: "type", label: "Type" },
  { key: "headline", label: "Headline" },
  { key: "subheadline", label: "Subheadline" },
  { key: "ctaLabel", label: "CTA label" },
  { key: "ctaHref", label: "CTA link" },
  { key: "gradient", label: "Gradient" },
  { key: "placement", label: "Placement" },
  { key: "status", label: "Status" },
  { key: "priority", label: "Priority" },
  { key: "image", label: "Image" },
];

function thumbLabel(c: Campaign): string {
  const trimmed = c.name.trim();
  return trimmed ? trimmed.charAt(0).toUpperCase() : "C";
}

export function CampaignsPage() {
  const qc = useQueryClient();
  const toast = useToast();

  const [typeFilter, setTypeFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  const qs = (() => {
    const p = new URLSearchParams();
    if (typeFilter) p.set("type", typeFilter);
    if (statusFilter) p.set("status", statusFilter);
    return p.toString();
  })();

  const campaignsQ = useQuery({
    queryKey: ["campaigns", typeFilter, statusFilter],
    queryFn: () => api.campaigns(qs),
  });

  const [editing, setEditing] = useState<CampaignForm | null>(null);
  const [previewing, setPreviewing] = useState(false);
  const [deleting, setDeleting] = useState<Campaign | null>(null);
  const [rejecting, setRejecting] = useState<Campaign | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [analyticsFor, setAnalyticsFor] = useState<Campaign | null>(null);

  const invalidate = () => qc.invalidateQueries({ queryKey: ["campaigns"] });
  const onError = (e: unknown) =>
    toast.error(e instanceof ApiError ? e.message : "Something went wrong. Are you signed in as admin?");

  const saveMut = useMutation({
    mutationFn: (c: CampaignForm) => (c.id ? api.updateCampaign(c.id, c) : api.createCampaign(c)),
    onSuccess: (_d, c) => {
      toast.success(c.id ? "Campaign updated." : "Campaign created.");
      setEditing(null);
      invalidate();
    },
    onError,
  });
  const deleteMut = useMutation({
    mutationFn: (c: Campaign) => api.deleteCampaign(c.id),
    onSuccess: () => {
      toast.success("Campaign removed.");
      setDeleting(null);
      invalidate();
    },
    onError,
  });
  const duplicateMut = useMutation({
    mutationFn: (c: Campaign) => api.duplicateCampaign(c.id),
    onSuccess: () => {
      toast.success("Campaign duplicated.");
      invalidate();
    },
    onError,
  });
  const pauseMut = useMutation({
    mutationFn: (c: Campaign) => api.pauseCampaign(c.id),
    onSuccess: invalidate,
    onError,
  });
  const resumeMut = useMutation({
    mutationFn: (c: Campaign) => api.resumeCampaign(c.id),
    onSuccess: invalidate,
    onError,
  });
  const approveMut = useMutation({
    mutationFn: (c: Campaign) => api.approveCampaign(c.id),
    onSuccess: () => {
      toast.success("Campaign approved.");
      invalidate();
    },
    onError,
  });
  const rejectMut = useMutation({
    mutationFn: ({ c, reason }: { c: Campaign; reason: string }) => api.rejectCampaign(c.id, reason),
    onSuccess: () => {
      toast.success("Campaign rejected.");
      setRejecting(null);
      setRejectReason("");
      invalidate();
    },
    onError,
  });

  const analyticsQ = useQuery({
    queryKey: ["campaign-analytics", analyticsFor?.id],
    queryFn: () => api.campaignAnalytics(analyticsFor!.id),
    enabled: !!analyticsFor,
  });

  const campaigns = campaignsQ.data ?? [];
  const save = () => editing && saveMut.mutate(editing);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    save();
  };

  const isVideo = editing?.bannerType === "video";
  const showCountdown = editing?.bannerType === "countdown" || editing?.type === "flash_sale";

  return (
    <div>
      <PageHeader
        title="Campaigns"
        description="Advanced advertisement engine — banners, flash sales, video, AI-personalized creatives with A/B testing and approval flow."
        actions={
          <Button variant="aurora" onClick={() => setEditing(empty())}>
            <Plus /> New campaign
          </Button>
        }
      />

      <div className="mb-5">
        <PagePreview
          routes={[{ path: "/", label: "Home page" }, { path: "/deals", label: "Deals" }]}
          note="Approved campaigns in their date window render here."
        />
      </div>

      <div className="mb-4 grid grid-cols-2 gap-3 sm:max-w-md">
        <Field label="Filter by type">
          <Select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
            <option value="">All types</option>
            {TYPES.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Filter by status">
          <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="">All statuses</option>
            {STATUSES.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </Select>
        </Field>
      </div>

      <QueryState isLoading={campaignsQ.isLoading} error={campaignsQ.error}>
        {campaigns.length === 0 ? (
          <StatePanel title="No campaigns yet" icon={<Megaphone />}>
            Launch your first advertisement campaign to drive impressions and conversions.
          </StatePanel>
        ) : (
          <div className="space-y-2.5">
            {campaigns.map((c) => {
              const canModerate = c.status === "pending" || c.status === "draft";
              const isPaused = c.status === "paused";
              return (
                <Card key={c.id} className="flex flex-wrap items-center gap-4 p-4">
                  <div
                    className={`grid size-12 shrink-0 place-items-center rounded-xl bg-gradient-to-br ${c.gradient} font-display text-lg font-bold text-white`}
                  >
                    {thumbLabel(c)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-semibold tracking-tight">{c.name}</p>
                      <Badge>{labelFor(TYPES, c.type)}</Badge>
                      <Badge tone="primary">{labelFor(BANNER_TYPES, c.bannerType)}</Badge>
                      <Badge tone={statusTone(c.status)}>{labelFor(STATUSES, c.status)}</Badge>
                    </div>
                    <p className="mt-1 truncate text-sm text-muted-foreground">
                      {c.headline || "—"}
                      {c.placement ? ` · ${labelFor(PLACEMENTS, c.placement)}` : ""}
                      {` · priority ${c.priority}`}
                    </p>
                    <div className="mt-1.5 flex flex-wrap gap-3 text-xs text-muted-foreground">
                      <span>{c.impressions.toLocaleString("en-IN")} impr</span>
                      <span>{c.clicks.toLocaleString("en-IN")} clicks</span>
                      <span>{c.conversions.toLocaleString("en-IN")} conv</span>
                      <span>CTR {ctr(c.clicks, c.impressions).toFixed(2)}%</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <Button variant="ghost" size="icon" onClick={() => setEditing(c)} aria-label="Edit">
                      <Pencil />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => duplicateMut.mutate(c)}
                      aria-label="Duplicate"
                    >
                      <Copy />
                    </Button>
                    {isPaused ? (
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => resumeMut.mutate(c)}
                        aria-label="Resume"
                      >
                        <Play />
                      </Button>
                    ) : (
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => pauseMut.mutate(c)}
                        aria-label="Pause"
                      >
                        <Pause />
                      </Button>
                    )}
                    {canModerate && (
                      <>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="text-success"
                          onClick={() => approveMut.mutate(c)}
                          aria-label="Approve"
                        >
                          <Check />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="text-destructive"
                          onClick={() => {
                            setRejectReason("");
                            setRejecting(c);
                          }}
                          aria-label="Reject"
                        >
                          <X />
                        </Button>
                      </>
                    )}
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => setAnalyticsFor(c)}
                      aria-label="Analytics"
                    >
                      <BarChart3 />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="text-destructive"
                      onClick={() => setDeleting(c)}
                      aria-label="Delete"
                    >
                      <Trash2 />
                    </Button>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </QueryState>

      {/* Create / Edit */}
      <Modal
        open={!!editing}
        onClose={() => setEditing(null)}
        title={editing?.id ? "Edit campaign" : "New campaign"}
        description="Advertisement engine creative + targeting."
        className="max-w-2xl"
      >
        {editing && (
          <form onSubmit={submit} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <Field label="Name">
                <Input
                  value={editing.name ?? ""}
                  onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                  placeholder="Diwali Hero Blast"
                  required
                />
              </Field>
              <Field label="Status">
                <Select
                  value={editing.status ?? "draft"}
                  onChange={(e) => setEditing({ ...editing, status: e.target.value })}
                >
                  {STATUSES.map((s) => (
                    <option key={s.value} value={s.value}>
                      {s.label}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Field label="Type">
                <Select
                  value={editing.type ?? "hero_banner"}
                  onChange={(e) => setEditing({ ...editing, type: e.target.value })}
                >
                  {TYPES.map((t) => (
                    <option key={t.value} value={t.value}>
                      {t.label}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Banner type">
                <Select
                  value={editing.bannerType ?? "image"}
                  onChange={(e) => setEditing({ ...editing, bannerType: e.target.value })}
                >
                  {BANNER_TYPES.map((b) => (
                    <option key={b.value} value={b.value}>
                      {b.label}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Field label="Headline">
                <Input
                  value={editing.headline ?? ""}
                  onChange={(e) => setEditing({ ...editing, headline: e.target.value })}
                  placeholder="Biggest sale of the year"
                />
              </Field>
              <Field label="Subheadline">
                <Input
                  value={editing.subheadline ?? ""}
                  onChange={(e) => setEditing({ ...editing, subheadline: e.target.value })}
                  placeholder="Up to 80% off"
                />
              </Field>
            </div>

            <Field label="Image">
              <ImageInput
                value={editing.image}
                onChange={(url) => setEditing({ ...editing, image: url })}
              />
            </Field>

            {isVideo && (
              <Field label="Video">
                <ImageInput
                  value={editing.videoUrl}
                  onChange={(url) => setEditing({ ...editing, videoUrl: url })}
                  accept="video/*"
                  placeholder="https://… or upload a video"
                />
              </Field>
            )}

            <div className="grid grid-cols-2 gap-3">
              <Field label="CTA label">
                <Input
                  value={editing.ctaLabel ?? ""}
                  onChange={(e) => setEditing({ ...editing, ctaLabel: e.target.value })}
                  placeholder="Shop now"
                />
              </Field>
              <Field label="CTA href">
                <Input
                  value={editing.ctaHref ?? ""}
                  onChange={(e) => setEditing({ ...editing, ctaHref: e.target.value })}
                  placeholder="/sale/diwali"
                />
              </Field>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Field label="Gradient" hint="Tailwind gradient stops, e.g. from-violet-500 to-fuchsia-500">
                <Input
                  value={editing.gradient ?? ""}
                  onChange={(e) => setEditing({ ...editing, gradient: e.target.value })}
                  placeholder="from-violet-500 to-fuchsia-500"
                />
              </Field>
              <Field label="Placement">
                <Select
                  value={editing.placement ?? "hero"}
                  onChange={(e) => setEditing({ ...editing, placement: e.target.value })}
                >
                  {PLACEMENTS.map((p) => (
                    <option key={p.value} value={p.value}>
                      {p.label}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Field label="Priority">
                <Input
                  type="number"
                  value={String(editing.priority ?? 0)}
                  onChange={(e) => setEditing({ ...editing, priority: Number(e.target.value) || 0 })}
                />
              </Field>
              <Field label="Budget (₹)">
                <Input
                  type="number"
                  value={String(editing.budget ?? 0)}
                  onChange={(e) => setEditing({ ...editing, budget: Number(e.target.value) || 0 })}
                />
              </Field>
            </div>

            {showCountdown && (
              <Field label="Countdown to" hint="When the timer expires">
                <Input
                  type="datetime-local"
                  value={toLocalInput(editing.countdownTo)}
                  onChange={(e) => setEditing({ ...editing, countdownTo: toIso(e.target.value) })}
                />
              </Field>
            )}

            <div className="grid grid-cols-2 gap-3">
              <Field label="Regions" hint="comma-separated">
                <Input
                  value={editing.regions ?? ""}
                  onChange={(e) => setEditing({ ...editing, regions: e.target.value })}
                  placeholder="IN-MH, IN-KA"
                />
              </Field>
              <Field label="Segments" hint="comma-separated">
                <Input
                  value={editing.segments ?? ""}
                  onChange={(e) => setEditing({ ...editing, segments: e.target.value })}
                  placeholder="prime, new_user"
                />
              </Field>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Field label="Categories" hint="comma-separated">
                <Input
                  value={editing.categories ?? ""}
                  onChange={(e) => setEditing({ ...editing, categories: e.target.value })}
                  placeholder="electronics, fashion"
                />
              </Field>
              <Field label="Devices" hint="comma-separated">
                <Input
                  value={editing.devices ?? ""}
                  onChange={(e) => setEditing({ ...editing, devices: e.target.value })}
                  placeholder="mobile, desktop"
                />
              </Field>
            </div>

            <Field label="Product IDs" hint="comma-separated">
              <Input
                value={editing.productIds ?? ""}
                onChange={(e) => setEditing({ ...editing, productIds: e.target.value })}
                placeholder="prod_1, prod_2"
              />
            </Field>

            <div className="grid grid-cols-2 gap-3">
              <Field label="Starts at">
                <Input
                  type="datetime-local"
                  value={toLocalInput(editing.startsAt)}
                  onChange={(e) => setEditing({ ...editing, startsAt: toIso(e.target.value) })}
                />
              </Field>
              <Field label="Ends at">
                <Input
                  type="datetime-local"
                  value={toLocalInput(editing.endsAt)}
                  onChange={(e) => setEditing({ ...editing, endsAt: toIso(e.target.value) })}
                />
              </Field>
            </div>

            <div className="flex items-center justify-between rounded-xl border border-border bg-background/40 px-3 py-2">
              <span className="text-sm font-medium">A/B testing enabled</span>
              <Switch
                checked={editing.abEnabled ?? false}
                onChange={(v) => setEditing({ ...editing, abEnabled: v })}
              />
            </div>

            <Button
              type="button"
              variant="outline"
              className="w-full"
              onClick={() => setPreviewing(true)}
            >
              <Eye /> Preview changes
            </Button>
            <ConfirmBar
              onCancel={() => setEditing(null)}
              onConfirm={save}
              confirmLabel={editing.id ? "Save changes" : "Create campaign"}
              loading={saveMut.isPending}
            />
            <button type="submit" className="hidden" aria-hidden="true" tabIndex={-1} />
          </form>
        )}
      </Modal>

      {/* Before / after preview */}
      <Modal
        open={previewing && !!editing}
        onClose={() => setPreviewing(false)}
        title="Preview changes"
        description="Before vs after — how this campaign banner appears on the storefront."
        className="max-w-4xl"
      >
        {editing && (
          <div className="space-y-5">
            <DiffPreview
              before={
                editing.id
                  ? ((campaigns.find((c) => c.id === editing.id) as CampaignForm) ?? null)
                  : null
              }
              after={editing}
              fields={CAMPAIGN_FIELDS}
              render={(v) => <CampaignCard campaign={v} />}
            />
            <ConfirmBar
              onCancel={() => setPreviewing(false)}
              onConfirm={() => {
                setPreviewing(false);
                save();
              }}
              confirmLabel={editing.id ? "Save changes" : "Create campaign"}
              loading={saveMut.isPending}
            />
          </div>
        )}
      </Modal>

      {/* Reject */}
      <Modal
        open={!!rejecting}
        onClose={() => setRejecting(null)}
        title="Reject campaign?"
        description={rejecting?.name}
      >
        <Field label="Reason" hint="Shown to the campaign owner">
          <Textarea
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            placeholder="Creative violates brand guidelines…"
          />
        </Field>
        <ConfirmBar
          destructive
          confirmLabel="Reject campaign"
          loading={rejectMut.isPending}
          onCancel={() => setRejecting(null)}
          onConfirm={() => rejecting && rejectMut.mutate({ c: rejecting, reason: rejectReason })}
        />
      </Modal>

      {/* Analytics */}
      <Modal
        open={!!analyticsFor}
        onClose={() => setAnalyticsFor(null)}
        title="Campaign analytics"
        description={analyticsFor?.name}
        className="max-w-2xl"
      >
        <QueryState isLoading={analyticsQ.isLoading} error={analyticsQ.error}>
          {analyticsQ.data && <AnalyticsBody a={analyticsQ.data} />}
        </QueryState>
      </Modal>

      {/* Delete */}
      <Modal
        open={!!deleting}
        onClose={() => setDeleting(null)}
        title="Delete campaign?"
        description={deleting?.name}
      >
        <p className="text-sm text-muted-foreground">
          This advertisement campaign and its variants will be removed permanently. This can't be undone.
        </p>
        <ConfirmBar
          destructive
          confirmLabel="Delete campaign"
          loading={deleteMut.isPending}
          onCancel={() => setDeleting(null)}
          onConfirm={() => deleting && deleteMut.mutate(deleting)}
        />
      </Modal>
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

function AnalyticsBody({ a }: { a: CampaignAnalytics }) {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <StatTile label="Impressions" value={a.impressions.toLocaleString("en-IN")} />
        <StatTile label="Clicks" value={a.clicks.toLocaleString("en-IN")} />
        <StatTile label="CTR" value={`${a.ctr.toFixed(2)}%`} />
        <StatTile label="Conversions" value={a.conversions.toLocaleString("en-IN")} />
        <StatTile label="Conversion rate" value={`${a.conversionRate.toFixed(2)}%`} />
        <StatTile label="Revenue" value={`₹${a.revenue.toLocaleString("en-IN")}`} />
        <StatTile label="Revenue / impression" value={`₹${a.revenuePerImpression.toFixed(2)}`} />
      </div>

      {a.variants.length > 0 && (
        <div>
          <p className="mb-2 text-xs font-semibold text-muted-foreground">A/B variants</p>
          <div className="overflow-hidden rounded-xl border border-border">
            <table className="w-full text-sm">
              <thead className="bg-secondary/50 text-xs text-muted-foreground">
                <tr>
                  <th className="px-3 py-2 text-left font-semibold">Variant</th>
                  <th className="px-3 py-2 text-right font-semibold">Impr</th>
                  <th className="px-3 py-2 text-right font-semibold">Clicks</th>
                  <th className="px-3 py-2 text-right font-semibold">CTR</th>
                </tr>
              </thead>
              <tbody>
                {a.variants.map((v) => (
                  <tr key={v.label} className="border-t border-border">
                    <td className="px-3 py-2 font-medium">{v.label}</td>
                    <td className="px-3 py-2 text-right">{v.impressions.toLocaleString("en-IN")}</td>
                    <td className="px-3 py-2 text-right">{v.clicks.toLocaleString("en-IN")}</td>
                    <td className="px-3 py-2 text-right">{v.ctr.toFixed(2)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
