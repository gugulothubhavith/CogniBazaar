import type {
  ActivityItem,
  Ad,
  AdminOrder,
  PublicSettings,
  DbFilter,
  DbRowsPage,
  DbTableSchema,
  DbTableSummary,
  AnalyticsPerformance,
  AnalyticsCohorts,
  AnalyticsOverview,
  AgentSnapshot,
  AiInsight,
  AiJob,
  AiModuleInfo,
  AppRelease,
  AppSetting,
  AuthResponse,
  Banner,
  BlockedIpRow,
  Campaign,
  CampaignAnalytics,
  CampaignVariant,
  Category,
  BugReportRow,
  BugStats,
  Complaint,
  ComplaintMessage,
  ComplaintStats,
  ComplaintThread,
  ReturnRequest,
  ReturnsPolicy,
  ControlCenter,
  Coupon,
  DbBackup,
  DbHealth,
  DbMetrics,
  DbOverview,
  Discount,
  ExecutiveOverview,
  FeatureFlag,
  Invoice,
  InvoiceFull,
  LogEntry,
  ModerationReview,
  ModerationStats,
  MyPermissions,
  NotificationTemplate,
  PermissionDef,
  Product,
  ProductList,
  RevenuePoint,
  Role,
  Sale,
  ScheduledJob,
  StaffMember,
  StaffRole,
  ProvisionedStaff,
  SchedulerCalendar,
  SecurityIncidentRow,
  Seller,
  SellerAdmin,
  SellerDashboard,
  SellerMessage,
  SellerProductRow,
  SentNotification,
  SeriesPoint,
  SubscriptionPlan,
  SystemMetrics,
  ThreatEventRow,
  ThreatOverview,
  UserRow,
  UserStatus,
} from "./types";

// Defined in ./api-base so the connectivity store can use it without importing
// this module (which imports the connectivity store).
import { isMutation } from "@cognibazaar/ui";
import { BASE } from "./api-base";
import { currentConnectivity, reportNetworkFailure } from "./connectivity";

export { API_BASE } from "./api-base";
const TOKEN_KEY = "cb_admin_token";
const REFRESH_KEY = "cb_admin_refresh";
/** Credential-free marker: "this browser has an established session". */
const SESSION_KEY = "cb_admin_session";

/**
 * Fired when the session is unrecoverable — the refresh token is missing,
 * expired, or was rejected. `AuthProvider` listens and drops back to the sign-in
 * screen. Without this the React `user` state stayed populated while every
 * request 401'd, so the admin looked signed in but showed "Missing bearer
 * token" on every panel.
 */
export const SESSION_EXPIRED_EVENT = "cb-admin-session-expired";

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public offline = false,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}
export function setToken(token: string | null) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(SESSION_KEY, "1");
  } else {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(SESSION_KEY);
  }
}

/**
 * Do we believe a session exists?
 *
 * Replaces the old `getRefreshToken()` truthiness checks. Those read a token
 * that now lives in a cookie this code cannot see, so they would be false
 * forever and no 401 would ever be retried — the control plane would drop an
 * operator every 15 minutes.
 *
 * The access token alone is not a sufficient signal, because the case that
 * matters most is precisely the one where it has expired and been dropped while
 * the refresh cookie is still good. `SESSION_KEY` is a plain "this browser
 * signed in once" marker — it carries no credential, so leaving it readable
 * costs nothing, and it survives access-token expiry. The API still decides.
 */
export function hasSession(): boolean {
  return Boolean(getToken() ?? localStorage.getItem(SESSION_KEY));
}

/**
 * Kept as a no-op sink for the refresh token.
 *
 * The API returns one in the login body and also sets it as an httpOnly cookie.
 * Persisting the body copy here would put a 7-day credential back into
 * localStorage, where any injected script can read it — the exact exposure the
 * cookie exists to close. Callers stay unchanged; the value is dropped, and any
 * token stored by a pre-migration session is cleared out.
 */
export function setRefreshToken(_token: string | null) {
  localStorage.removeItem(REFRESH_KEY);
}

/** Drop both tokens and tell the app to return to the sign-in screen. */
export function endSession() {
  setToken(null);
  setRefreshToken(null);
  window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
}

// A single in-flight refresh shared by every caller, so a page that fires six
// queries at once triggers exactly one /auth/refresh round-trip rather than six
// — which would fail, because refresh tokens are single-use and rotated.
let refreshInFlight: Promise<string | null> | null = null;

async function refreshAccessToken(): Promise<string | null> {
  // The refresh token is an httpOnly cookie now (apps/api/src/auth/
  // refresh-cookie.ts), so there is nothing to look up here and nothing to
  // persist afterwards — the API rotates the cookie itself on every use.
  if (!refreshInFlight) {
    refreshInFlight = (async () => {
      try {
        const res = await fetch(`${BASE}/api/auth/refresh`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          // In dev `BASE` is "" and Vite proxies /api to the API, so this is a
          // same-origin call; in production the admin sits behind the same
          // nginx. `include` covers the case where BASE names another origin.
          credentials: "include",
          body: "{}",
        });
        if (!res.ok) {
          endSession();
          return null;
        }
        const data = (await res.json()) as { accessToken: string };
        setToken(data.accessToken);
        return data.accessToken;
      } catch {
        // Network failure — keep the session so a reconnect can recover.
        return null;
      } finally {
        refreshInFlight = null;
      }
    })();
  }
  return refreshInFlight;
}

type Options = Omit<RequestInit, "body"> & { body?: unknown; auth?: boolean };

async function request<T>(path: string, opts: Options = {}): Promise<T> {
  const { body, auth = true, headers, ...rest } = opts;

  // Refuse writes while offline rather than firing them into the dark. A failed
  // read is a panel that shows nothing; a failed write is unknowable — the
  // operator cannot tell a request that never left from one the API applied and
  // whose response was lost, so retrying might approve a seller or release a
  // payout twice.
  if (isMutation(rest.method) && currentConnectivity() === "offline") {
    throw new ApiError(0, "Offline — this change was not sent. Try again once reconnected.", true);
  }

  const h = new Headers(headers);
  if (body !== undefined) h.set("Content-Type", "application/json");
  const token = getToken();
  if (auth && token) h.set("Authorization", `Bearer ${token}`);

  let res: Response;
  // Default 30s timeout (uploads/restores can be slow) so the UI never hangs forever.
  const timeout = AbortSignal.timeout(30_000);
  const signal = rest.signal ? AbortSignal.any([rest.signal, timeout]) : timeout;
  try {
    res = await fetch(`${BASE}/api${path}`, {
      ...rest,
      signal,
      headers: h,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    // Network failure — the API isn't reachable. Tell the connectivity gate at
    // once rather than leaving it to notice on its next heartbeat, so the
    // offline screen appears with the failure instead of seconds after it.
    reportNetworkFailure();
    throw new ApiError(0, "Can't reach the CogniBazaar API. Is it running on :4000?", true);
  }

  // The access token lives 15 minutes. On expiry, refresh once and replay the
  // request so the administrator never sees a spurious auth error mid-session.
  if (res.status === 401 && auth && hasSession()) {
    const fresh = await refreshAccessToken();
    if (fresh) {
      h.set("Authorization", `Bearer ${fresh}`);
      try {
        res = await fetch(`${BASE}/api${path}`, {
          ...rest,
          signal: AbortSignal.timeout(30_000),
          headers: h,
          body: body !== undefined ? JSON.stringify(body) : undefined,
        });
      } catch {
        throw new ApiError(0, "Can't reach the CogniBazaar API. Is it running on :4000?", true);
      }
    }
  }

  // Still unauthorised after a refresh attempt (or with no refresh token at
  // all) — the session is genuinely over, so sign out rather than leaving the
  // UI populated while every panel fails.
  if (res.status === 401 && auth) {
    endSession();
  }
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const data = (await res.json()) as { message?: string | string[] };
      if (data.message)
        message = Array.isArray(data.message) ? data.message.join(", ") : data.message;
    } catch {
      /* non-JSON error body */
    }
    throw new ApiError(res.status, message);
  }
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

/** Multipart upload — returns the absolute URL of the stored file. */
async function uploadFile(
  file: File,
): Promise<{ url: string; filename: string; size: number; mime: string }> {
  const form = new FormData();
  form.append("file", file);
  const h = new Headers();
  const token = getToken();
  if (token) h.set("Authorization", `Bearer ${token}`);
  let res: Response;
  const send = () => fetch(`${BASE}/api/uploads`, { method: "POST", headers: h, body: form });
  try {
    res = await send();
    // Same 15-minute expiry as `request()` — refresh once and re-send rather
    // than failing an upload the administrator has already waited on.
    if (res.status === 401 && hasSession()) {
      const fresh = await refreshAccessToken();
      if (fresh) {
        h.set("Authorization", `Bearer ${fresh}`);
        res = await send();
      }
    }
    if (res.status === 401) endSession();
  } catch {
    throw new ApiError(0, "Can't reach the CogniBazaar API. Is it running on :4000?", true);
  }
  if (!res.ok) {
    let message = `Upload failed (${res.status})`;
    try {
      const data = (await res.json()) as { message?: string | string[] };
      if (data.message)
        message = Array.isArray(data.message) ? data.message.join(", ") : data.message;
    } catch {
      /* non-JSON */
    }
    throw new ApiError(res.status, message);
  }
  return (await res.json()) as { url: string; filename: string; size: number; mime: string };
}

/** Build a `?a=1&b=2` suffix, dropping undefined values. Empty when nothing is set. */
function qs(params: Record<string, string | number | undefined>): string {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined) sp.set(k, String(v));
  }
  const s = sp.toString();
  return s ? `?${s}` : "";
}

export const api = {
  // ── Auth ──
  login: (email: string, password: string) =>
    request<AuthResponse>("/auth/login", {
      method: "POST",
      body: { email, password },
      auth: false,
    }),
  me: () => request<AuthResponse["user"]>("/auth/me"),

  // ── Staff RBAC ──
  myPermissions: () => request<MyPermissions>("/rbac/me"),

  // ── Analytics ──
  /** Non-secret platform config, including where the storefront is served from. */
  publicSettings: () => request<PublicSettings>("/settings/public", { auth: false }),

  // ── Database Center: table browser ──
  dbTables: () => request<DbTableSummary[]>("/database/tables"),
  dbTableSchema: (model: string) => request<DbTableSchema>(`/database/tables/${model}/schema`),
  dbTableRows: (
    model: string,
    q: { filters?: DbFilter[]; search?: string; sortField?: string; sortDirection?: "asc" | "desc"; page?: number; pageSize?: number },
  ) =>
    request<DbRowsPage>(
      `/database/tables/${model}/rows${qs({
        filters: q.filters?.length ? JSON.stringify(q.filters) : undefined,
        search: q.search || undefined,
        sortField: q.sortField,
        sortDirection: q.sortDirection,
        page: q.page,
        pageSize: q.pageSize,
      })}`,
    ),
  dbTableRow: (model: string, id: string) =>
    request<{ model: string; row: Record<string, unknown> }>(`/database/tables/${model}/rows/${id}`),
  dbUpdateRowField: (model: string, id: string, field: string, value: unknown) =>
    request<{ ok: true; field: string; value: unknown }>(`/database/tables/${model}/rows/${id}`, {
      method: "PATCH",
      body: { field, value },
    }),
  dbTableExportPath: (model: string, q: { filters?: DbFilter[]; search?: string }) =>
    `/database/tables/${model}/export${qs({
      filters: q.filters?.length ? JSON.stringify(q.filters) : undefined,
      search: q.search || undefined,
    })}`,

  analyticsOverview: (q: { days?: number; from?: string; to?: string } = {}) =>
    request<AnalyticsOverview>(`/analytics/overview${qs(q)}`),
  analyticsCohorts: (months = 6) => request<AnalyticsCohorts>(`/analytics/cohorts?months=${months}`),
  analyticsPerformance: (q: { days?: number; limit?: number } = {}) =>
    request<AnalyticsPerformance>(`/analytics/performance${qs(q)}`),
  /** CSV export URL — opened directly so the browser handles the download. */
  analyticsExportPath: (dataset: string, days: number) =>
    `/analytics/export?dataset=${encodeURIComponent(dataset)}&days=${days}`,
  rbacPermissions: () => request<PermissionDef[]>("/rbac/permissions"),
  rbacRoles: () => request<StaffRole[]>("/rbac/roles"),
  createRole: (body: { key: string; name: string; description?: string; permissions: string[] }) =>
    request<{ id: string; key: string }>("/rbac/roles", { method: "POST", body }),
  updateRole: (id: string, body: { name?: string; description?: string; permissions?: string[] }) =>
    request<{ ok: true }>(`/rbac/roles/${id}`, { method: "PATCH", body }),
  deleteRole: (id: string) => request<{ ok: true }>(`/rbac/roles/${id}`, { method: "DELETE" }),
  staffList: () => request<StaffMember[]>("/rbac/staff"),
  createStaff: (body: { email: string; name: string; roleId: string; department?: string }) =>
    request<ProvisionedStaff>("/rbac/staff", { method: "POST", body }),
  updateStaff: (userId: string, body: { roleId?: string; department?: string; suspended?: boolean }) =>
    request<{ ok: true }>(`/rbac/staff/${userId}`, { method: "PATCH", body }),
  resetStaffPassword: (userId: string) =>
    request<{ temporaryPassword: string; notice: string }>(`/rbac/staff/${userId}/reset-password`, {
      method: "POST",
    }),
  revokeStaff: (userId: string) => request<{ ok: true }>(`/rbac/staff/${userId}`, { method: "DELETE" }),

  // ── Accounts (admin-only) ──
  users: () => request<UserRow[]>("/auth/users"),
  setUserRole: (id: string, role: Role) =>
    request<UserRow>(`/auth/users/${id}/role`, { method: "PATCH", body: { role } }),
  setUserStatus: (id: string, status: UserStatus) =>
    request<UserRow>(`/auth/users/${id}/status`, { method: "PATCH", body: { status } }),

  // ── Catalog (public reads) ──
  categories: () => request<Category[]>("/catalog/categories", { auth: false }),
  sellers: () => request<Seller[]>("/catalog/sellers", { auth: false }),
  products: (qs = "") =>
    request<ProductList>(`/catalog/products${qs ? `?${qs}` : ""}`, { auth: false }),
  // Page through the catalog (server caps limit at 60) to get every product.
  allProducts: async (qs = "") => {
    const out: Product[] = [];
    let page = 1;
    for (;;) {
      const sep = qs ? "&" : "";
      const res = await request<ProductList>(`/catalog/products?${qs}${sep}page=${page}&limit=60`, {
        auth: false,
      });
      out.push(...res.items);
      if (out.length >= res.total || res.items.length === 0) break;
      page += 1;
      if (page > 25) break; // safety bound
    }
    return out;
  },

  // ── Catalog writes (admin) ──
  createProduct: (body: Partial<Product> & { highlights?: string[] }) =>
    request<Product>("/catalog/products", { method: "POST", body }),
  updateProduct: (id: string, body: Partial<Product> & { highlights?: string[] }) =>
    request<Product>(`/catalog/products/${id}`, { method: "PATCH", body }),
  deleteProduct: (id: string) => request<void>(`/catalog/products/${id}`, { method: "DELETE" }),
  createCategory: (body: {
    slug: string;
    name: string;
    emoji?: string;
    imageUrl?: string | null;
    commissionPct?: number;
    commissionEnabled?: boolean;
  }) => request<Category>("/catalog/categories", { method: "POST", body }),
  updateCategory: (
    slug: string,
    body: Partial<{
      slug: string;
      name: string;
      emoji: string;
      imageUrl: string | null;
      commissionPct: number;
      commissionEnabled: boolean;
    }>,
  ) => request<Category>(`/catalog/categories/${slug}`, { method: "PATCH", body }),
  deleteCategory: (slug: string) =>
    request<void>(`/catalog/categories/${slug}`, { method: "DELETE" }),

  // ── Advertisements (8-column grid) ──
  ads: (placement?: string) =>
    request<Ad[]>(`/cms/ads${placement ? `?placement=${placement}` : ""}`, { auth: false }),
  createAd: (body: Partial<Ad>) => request<Ad>("/cms/ads", { method: "POST", body }),
  updateAd: (id: string, body: Partial<Ad>) =>
    request<Ad>(`/cms/ads/${id}`, { method: "PATCH", body }),
  deleteAd: (id: string) => request<void>(`/cms/ads/${id}`, { method: "DELETE" }),

  // ── Feature flags / remote config ──
  flags: () => request<FeatureFlag[]>("/cms/flags", { auth: false }),
  upsertFlag: (body: { key: string; enabled?: boolean; description?: string }) =>
    request<FeatureFlag>("/cms/flags", { method: "POST", body }),
  setFlag: (id: string, enabled: boolean) =>
    request<FeatureFlag>(`/cms/flags/${id}`, { method: "PATCH", body: { enabled } }),
  deleteFlag: (id: string) => request<void>(`/cms/flags/${id}`, { method: "DELETE" }),

  // ── Banners (hero/strip/category, with scheduling) ──
  banners: (placement?: string) =>
    request<Banner[]>(`/cms/banners${placement ? `?placement=${placement}` : ""}`, {
      auth: false,
    }),
  createBanner: (body: Partial<Banner>) =>
    request<Banner>("/cms/banners", { method: "POST", body }),
  updateBanner: (id: string, body: Partial<Banner>) =>
    request<Banner>(`/cms/banners/${id}`, { method: "PATCH", body }),
  deleteBanner: (id: string) => request<void>(`/cms/banners/${id}`, { method: "DELETE" }),

  // ── Coupons / discounts ──
  coupons: () => request<Coupon[]>("/coupons"),
  createCoupon: (body: Partial<Coupon>) => request<Coupon>("/coupons", { method: "POST", body }),
  updateCoupon: (id: string, body: Partial<Coupon>) =>
    request<Coupon>(`/coupons/${id}`, { method: "PATCH", body }),
  deleteCoupon: (id: string) => request<void>(`/coupons/${id}`, { method: "DELETE" }),

  // ── Notifications (templates + broadcast) ──
  notificationTemplates: (category?: string) =>
    request<NotificationTemplate[]>(
      `/notifications/admin/templates${category ? `?category=${category}` : ""}`,
    ),
  createNotificationTemplate: (body: Partial<NotificationTemplate>) =>
    request<NotificationTemplate>("/notifications/admin/templates", { method: "POST", body }),
  updateNotificationTemplate: (id: string, body: Partial<NotificationTemplate>) =>
    request<NotificationTemplate>(`/notifications/admin/templates/${id}`, {
      method: "PATCH",
      body,
    }),
  deleteNotificationTemplate: (id: string) =>
    request<void>(`/notifications/admin/templates/${id}`, { method: "DELETE" }),
  sendNotification: (body: {
    title: string;
    body: string;
    channel?: string;
    type?: string;
    href?: string;
    userId?: string;
  }) => request<SentNotification>("/notifications/admin/send", { method: "POST", body }),

  // ── Master control center ──
  controlCenter: () => request<ControlCenter>("/cms/control-center"),

  // ── Support: invoices + complaints ──
  invoices: () => request<Invoice[]>("/support/invoices"),
  complaints: (status?: string, priority?: string, scope?: string, productId?: string) => {
    const qs = new URLSearchParams();
    if (status) qs.set("status", status);
    if (priority) qs.set("priority", priority);
    if (scope) qs.set("scope", scope);
    if (productId) qs.set("productId", productId);
    const s = qs.toString();
    return request<Complaint[]>(`/support/complaints${s ? `?${s}` : ""}`);
  },
  complaintStats: () => request<ComplaintStats>("/support/complaints/stats"),

  // ── Returns and replacements ──
  returnsPolicy: () => request<ReturnsPolicy>("/returns/policy"),
  returns: (status?: string, sellerId?: string) => {
    const q = new URLSearchParams();
    if (status) q.set("status", status);
    if (sellerId) q.set("sellerId", sellerId);
    const s = q.toString();
    return request<ReturnRequest[]>(`/returns${s ? `?${s}` : ""}`);
  },
  transitionReturn: (id: string, status: string, note?: string) =>
    request<ReturnRequest>(`/returns/${id}/status`, { method: "POST", body: { status, note } }),
  /**
   * The full conversation on a complaint.
   *
   * The list endpoint returns only the latest reply strings, which is why the
   * queue could show "resolved" against a thread nobody had read. Internal notes
   * are filtered server-side by the caller's role — this never sees a note it is
   * not entitled to.
   */
  complaintThread: (id: string) => request<ComplaintThread>(`/support/complaints/${id}/thread`),
  replyComplaint: (id: string, body: string, isInternal = false) =>
    request<ComplaintMessage>(`/support/complaints/${id}/messages`, {
      method: "POST",
      body: { body, isInternal },
    }),
  setComplaintStatus: (id: string, status: string, note?: string) =>
    request<Complaint>(`/support/complaints/${id}/status`, {
      method: "POST",
      body: { status, note },
    }),
  escalateComplaint: (id: string, reason: string) =>
    request<Complaint>(`/support/complaints/${id}/escalate`, { method: "POST", body: { reason } }),

  // ── Bug reports ──
  bugs: (status?: string, severity?: string) => {
    const q = new URLSearchParams();
    if (status) q.set("status", status);
    if (severity) q.set("severity", severity);
    const s = q.toString();
    return request<BugReportRow[]>(`/bugs${s ? `?${s}` : ""}`);
  },
  bugStats: () => request<BugStats>("/bugs/stats"),
  updateBug: (
    id: string,
    body: { status?: string; severity?: string; resolution?: string; duplicateOf?: string },
  ) => request<BugReportRow>(`/bugs/${id}`, { method: "PATCH", body }),

  updateComplaint: (id: string, body: Partial<Complaint>) =>
    request<Complaint>(`/support/complaints/${id}`, { method: "PATCH", body }),

  // ── Review moderation ──
  moderationReviews: (filter: "pending" | "flagged" | "all" = "pending") =>
    request<ModerationReview[]>(`/cms/moderation/reviews?filter=${filter}`),
  moderationStats: () => request<ModerationStats>("/cms/moderation/stats"),
  moderateReview: (id: string, status: "approved" | "rejected") =>
    request<ModerationReview>(`/cms/moderation/reviews/${id}`, {
      method: "PATCH",
      body: { status },
    }),

  // ── App releases (device update management) ──
  releases: (platform?: string) =>
    request<AppRelease[]>(`/releases${platform ? `?platform=${platform}` : ""}`, { auth: false }),
  createRelease: (body: Partial<AppRelease>) =>
    request<AppRelease>("/releases", { method: "POST", body }),
  updateRelease: (id: string, body: Partial<AppRelease>) =>
    request<AppRelease>(`/releases/${id}`, { method: "PATCH", body }),
  deleteRelease: (id: string) => request<void>(`/releases/${id}`, { method: "DELETE" }),

  // ════════════════ V2.0 advanced commerce ecosystem ════════════════

  // ── Campaigns (advertisement engine) ──
  campaigns: (qs = "") => request<Campaign[]>(`/campaigns${qs ? `?${qs}` : ""}`),
  campaign: (id: string) => request<Campaign>(`/campaigns/${id}`),
  createCampaign: (body: Partial<Campaign>) =>
    request<Campaign>("/campaigns", { method: "POST", body }),
  updateCampaign: (id: string, body: Partial<Campaign>) =>
    request<Campaign>(`/campaigns/${id}`, { method: "PATCH", body }),
  deleteCampaign: (id: string) => request<void>(`/campaigns/${id}`, { method: "DELETE" }),
  duplicateCampaign: (id: string) =>
    request<Campaign>(`/campaigns/${id}/duplicate`, { method: "POST" }),
  pauseCampaign: (id: string) => request<Campaign>(`/campaigns/${id}/pause`, { method: "POST" }),
  resumeCampaign: (id: string) => request<Campaign>(`/campaigns/${id}/resume`, { method: "POST" }),
  archiveCampaign: (id: string) =>
    request<Campaign>(`/campaigns/${id}/archive`, { method: "POST" }),
  approveCampaign: (id: string) =>
    request<Campaign>(`/campaigns/${id}/approve`, { method: "POST" }),
  rejectCampaign: (id: string, reason: string) =>
    request<Campaign>(`/campaigns/${id}/reject`, { method: "POST", body: { reason } }),
  scheduleCampaign: (id: string, startsAt?: string, endsAt?: string) =>
    request<Campaign>(`/campaigns/${id}/schedule`, { method: "POST", body: { startsAt, endsAt } }),
  campaignAnalytics: (id: string) => request<CampaignAnalytics>(`/campaigns/${id}/analytics`),
  createVariant: (id: string, body: Partial<CampaignVariant>) =>
    request<CampaignVariant>(`/campaigns/${id}/variants`, { method: "POST", body }),
  updateVariant: (variantId: string, body: Partial<CampaignVariant>) =>
    request<CampaignVariant>(`/campaigns/variants/${variantId}`, { method: "PATCH", body }),
  deleteVariant: (variantId: string) =>
    request<void>(`/campaigns/variants/${variantId}`, { method: "DELETE" }),

  // ── Sales ──
  sales: () => request<Sale[]>("/sales"),
  createSale: (body: Partial<Sale>) => request<Sale>("/sales", { method: "POST", body }),
  updateSale: (id: string, body: Partial<Sale>) =>
    request<Sale>(`/sales/${id}`, { method: "PATCH", body }),
  deleteSale: (id: string) => request<void>(`/sales/${id}`, { method: "DELETE" }),
  setSaleStatus: (id: string, status: string) =>
    request<Sale>(`/sales/${id}/status`, { method: "POST", body: { status } }),

  // ── Discounts (advanced engine) ──
  discounts: (scope?: string) => request<Discount[]>(`/discounts${scope ? `?scope=${scope}` : ""}`),
  createDiscount: (body: Partial<Discount>) =>
    request<Discount>("/discounts", { method: "POST", body }),
  updateDiscount: (id: string, body: Partial<Discount>) =>
    request<Discount>(`/discounts/${id}`, { method: "PATCH", body }),
  deleteDiscount: (id: string) => request<void>(`/discounts/${id}`, { method: "DELETE" }),
  toggleDiscount: (id: string) => request<Discount>(`/discounts/${id}/toggle`, { method: "POST" }),

  // ── Sellers (unified seller/retailer management) ──
  sellersAdmin: (status?: string) =>
    request<SellerAdmin[]>(`/sellers/admin${status ? `?status=${status}` : ""}`),
  pendingSellersCount: () => request<{ pending: number }>("/sellers/admin/pending/count"),
  sellerAdmin: (id: string) => request<SellerAdmin>(`/sellers/admin/${id}`),
  updateSellerAdmin: (id: string, body: Partial<SellerAdmin>) =>
    request<SellerAdmin>(`/sellers/admin/${id}`, { method: "PATCH", body }),
  setSellerStatus: (
    id: string,
    status: string,
    opts: { reason?: string; suspendDays?: number } = {},
  ) =>
    request<SellerAdmin>(`/sellers/admin/${id}/status`, {
      method: "POST",
      body: { status, reason: opts.reason, suspendDays: opts.suspendDays },
    }),
  sellerDashboard: (id: string) => request<SellerDashboard>(`/sellers/admin/${id}/dashboard`),
  sellerProductsAdmin: (id: string) => request<SellerProductRow[]>(`/sellers/admin/${id}/products`),
  // Direct messaging + chat permissions
  sellerMessages: (id: string) => request<SellerMessage[]>(`/sellers/admin/${id}/messages`),
  sendSellerMessage: (id: string, body: string, kind: "message" | "notice" = "message") =>
    request<SellerMessage>(`/sellers/admin/${id}/messages`, {
      method: "POST",
      body: { body, kind },
    }),
  setSellerChat: (id: string, enabled: boolean) =>
    request<SellerAdmin>(`/sellers/admin/${id}/chat`, { method: "POST", body: { enabled } }),
  getGlobalChat: () => request<{ enabled: boolean }>("/sellers/admin/chat/global"),
  setGlobalChat: (enabled: boolean) =>
    request<{ enabled: boolean }>("/sellers/admin/chat/global", {
      method: "POST",
      body: { enabled },
    }),
  // AI tools (shared seller/admin)
  aiDescribe: (body: { title: string; brand?: string; category?: string }) =>
    request<{ description: string }>("/sellers/ai/describe", { method: "POST", body }),
  aiSeo: (title: string) =>
    request<{ seoTitle: string; keywords: string[]; metaDescription: string }>("/sellers/ai/seo", {
      method: "POST",
      body: { title },
    }),
  aiPrice: (body: { price: number; mrp: number; category?: string }) =>
    request<{ recommendedPrice: number; reasoning: string }>("/sellers/ai/price", {
      method: "POST",
      body,
    }),

  // ── File uploads (returns an absolute URL) ──
  upload: (file: File) => uploadFile(file),

  // ── Scheduler ──
  scheduler: (qs = "") => request<ScheduledJob[]>(`/scheduler${qs ? `?${qs}` : ""}`),
  createJob: (body: Partial<ScheduledJob>) =>
    request<ScheduledJob>("/scheduler", { method: "POST", body }),
  updateJob: (id: string, body: Partial<ScheduledJob>) =>
    request<ScheduledJob>(`/scheduler/${id}`, { method: "PATCH", body }),
  deleteJob: (id: string) => request<void>(`/scheduler/${id}`, { method: "DELETE" }),
  runJob: (id: string) => request<ScheduledJob>(`/scheduler/${id}/run`, { method: "POST" }),
  cancelJob: (id: string) => request<ScheduledJob>(`/scheduler/${id}/cancel`, { method: "POST" }),
  schedulerCalendar: () => request<SchedulerCalendar>("/scheduler/calendar"),
  schedulerTimeline: () => request<ScheduledJob[]>("/scheduler/timeline"),

  // ── Database control center ──
  dbOverview: () => request<DbOverview>("/database/overview"),
  dbHealth: () => request<DbHealth>("/database/health"),
  dbBackups: () => request<DbBackup[]>("/database/backups"),
  dbCreateBackup: (label?: string) =>
    request<DbBackup>("/database/backup", { method: "POST", body: { label } }),
  dbRestore: (id: string) =>
    request<{ ok: boolean; restored: string; note: string }>(`/database/restore/${id}`, {
      method: "POST",
    }),
  dbMetrics: () => request<DbMetrics>("/database/metrics"),

  // ── AI Operating System ──
  aiModules: () => request<AiModuleInfo[]>("/ai-os/modules"),
  aiInsights: (module?: string) =>
    request<AiInsight[]>(`/ai-os/insights${module ? `?module=${module}` : ""}`),
  aiRun: (module: string, prompt?: string) =>
    request<AiJob>("/ai-os/run", { method: "POST", body: { module, prompt } }),
  aiJobs: (module?: string) => request<AiJob[]>(`/ai-os/jobs${module ? `?module=${module}` : ""}`),
  aiPinInsight: (body: Partial<AiInsight>) =>
    request<AiInsight>("/ai-os/insights", { method: "POST", body }),

  // ── Executive dashboard ──
  executiveOverview: () => request<ExecutiveOverview>("/executive/overview"),
  executiveActivity: () => request<ActivityItem[]>("/executive/activity"),
  clearExecutiveActivity: () =>
    request<{ clearedAt: string; scope: "self" }>("/executive/activity", { method: "DELETE" }),
  executiveRevenue: (days = 14) =>
    request<RevenuePoint[]>(`/executive/revenue-series?days=${days}`),

  // ── Advanced invoice document ──
  invoiceFull: (id: string) => request<InvoiceFull>(`/invoices/${id}/full`),
  invoiceHtml: (id: string) => request<{ html: string }>(`/invoices/${id}/html`),

  // ── Orders (fulfillment control) ──
  adminOrders: () => request<AdminOrder[]>("/orders/admin/all"),
  setOrderStatus: (id: string, status: string) =>
    request<AdminOrder>(`/orders/${id}/status`, { method: "PATCH", body: { status } }),

  // ── Platform settings (monetization: fee + master toggles) ──
  settings: () => request<AppSetting[]>("/settings"),
  updateSetting: (key: string, value: unknown) =>
    request<AppSetting>(`/settings/${key}`, { method: "PATCH", body: { value } }),

  // ── Seller subscription plans (Business Seller + AI Cogni) ──
  subscriptionPlans: () => request<SubscriptionPlan[]>("/subscriptions/admin/plans"),
  updateSubscriptionPlan: (key: string, body: Partial<SubscriptionPlan>) =>
    request<SubscriptionPlan>(`/subscriptions/admin/plans/${key}`, { method: "PATCH", body }),

  // ── SOC / AIOPS — 10 monitoring agents + system metrics ──
  aiopsAgents: () => request<AgentSnapshot[]>("/aiops/agents"),
  aiopsSystem: () => request<SystemMetrics>("/aiops/system"),
  aiopsHistory: (key: string) => request<SeriesPoint[]>(`/aiops/agents/${key}/history`),
  aiopsSeries: (agent?: string, take = 60) =>
    request<SeriesPoint[]>(`/aiops/series?take=${take}${agent ? `&agent=${agent}` : ""}`),
  aiopsLogs: (take = 100, level?: "info" | "warn" | "error") =>
    request<LogEntry[]>(`/aiops/logs?take=${take}${level ? `&level=${level}` : ""}`),

  // ── SOC / Threat response engine ──
  threatOverview: () => request<ThreatOverview>("/threat/overview"),
  threatEvents: (take = 100, kind?: string, level?: number) =>
    request<ThreatEventRow[]>(
      `/threat/events?take=${take}${kind ? `&kind=${kind}` : ""}${level ? `&level=${level}` : ""}`,
    ),
  threatIncidents: (status?: string) =>
    request<SecurityIncidentRow[]>(`/threat/incidents${status ? `?status=${status}` : ""}`),
  threatBlocked: () => request<BlockedIpRow[]>("/threat/blocked"),
  threatBlock: (ip: string, reason?: string) =>
    request<{ ok: boolean }>("/threat/block", { method: "POST", body: { ip, reason } }),
  threatUnblock: (ip: string) =>
    request<{ ok: boolean }>("/threat/unblock", { method: "POST", body: { ip } }),
  threatEmergency: (on: boolean, note?: string) =>
    request<{ threatLevel: number; emergencyMode: boolean }>("/threat/emergency", {
      method: "POST",
      body: { on, note },
    }),
  threatLevel: (level: number, note?: string) =>
    request<{ threatLevel: number; emergencyMode: boolean }>("/threat/level", {
      method: "POST",
      body: { level, note },
    }),
  threatResolveIncident: (id: string) =>
    request<SecurityIncidentRow>(`/threat/incidents/${id}/resolve`, { method: "POST" }),
  threatSimulate: (kind?: string) =>
    request<{ action: string; level: number; blocked: boolean }>("/threat/simulate", {
      method: "POST",
      body: { kind },
    }),
};
