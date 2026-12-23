// Contract types shared with the API and storefront come from the single source
// of truth, @cognibazaar/types (resolved via the Vite alias). Admin-only shapes
// (moderation, banners, looser form-facing enums) stay local below.
export type {
  Role,
  Category,
  Product,
  ProductList,
  Seller,
  FeatureFlag,
} from "@cognibazaar/types";

export type UserStatus = "active" | "suspended";

export type AdminUser = {
  id: string;
  email: string;
  name: string;
  role: import("@cognibazaar/types").Role;
  status?: UserStatus | string;
  phone?: string | null;
  twoFactorEnabled?: boolean;
  createdAt?: string;
};

export type AuthResponse = {
  user: AdminUser;
  accessToken: string;
  refreshToken: string;
};

// Admin form state treats placement/channel as free strings (the create/edit
// dialogs bind <select> values), so these stay looser than the API's enums.
export type Ad = {
  id: string;
  title: string;
  subtitle?: string | null;
  emoji?: string | null;
  image?: string | null;
  href: string;
  gradient: string;
  placement: string; // home | category
  column: number; // 1..8
  active: boolean;
  sortOrder: number;
};

export type Banner = {
  id: string;
  title: string;
  subtitle?: string | null;
  image?: string | null;
  href?: string | null;
  cta?: string | null;
  placement: string; // hero | strip | category
  gradient?: string | null;
  active: boolean;
  sortOrder: number;
  startsAt?: string | null;
  endsAt?: string | null;
};

export type CouponType = "percent" | "fixed" | "free_shipping" | "bxgy";
export type CouponScope = "orders" | "subscriptions" | "both";
export type Coupon = {
  id: string;
  code: string;
  description?: string | null;
  type: CouponType;
  value: number;
  minSubtotal: number;
  maxDiscount?: number | null;
  buyQty?: number | null;
  getQty?: number | null;
  usageLimit?: number | null;
  usedCount: number;
  active: boolean;
  // Where the code can be redeemed; subscription coupons may target one plan.
  applicableTo?: CouponScope;
  planKey?: string | null;
  startsAt?: string | null;
  endsAt?: string | null;
  createdAt?: string;
};

// ── Monetization: platform settings + seller subscription plans ──
export type AppSetting = {
  key: string;
  value: unknown;
  category?: string;
  description?: string | null;
  updatedAt?: string;
};

export type SubscriptionPlan = {
  key: string; // business_seller | ai_cogni
  name: string;
  description?: string | null;
  priceMonthly: number;
  priceHalf: number;
  priceYearly: number;
  features: string[];
  enabled: boolean;
  required: boolean;
};

export type NotificationTemplate = {
  id: string;
  key: string;
  name: string;
  channel: string; // email | push | in_app | sms | whatsapp
  category: string; // transactional | promotional
  subject: string;
  body: string;
  active: boolean;
  createdAt?: string;
};

export type SentNotification = {
  id: string;
  userId?: string | null;
  channel: string;
  type: string;
  title: string;
  body: string;
  href?: string | null;
  read: boolean;
  createdAt: string;
};

export type AdminOrderItem = {
  id: string;
  productId: string;
  title: string;
  emoji: string;
  /** Lead photo snapshotted at purchase; null for orders placed before the column existed. */
  image: string | null;
  price: number;
  qty: number;
};

export type AdminOrder = {
  id: string;
  total: number;
  status: string; // placed | packed | shipped | out_for_delivery | delivered | cancelled
  approvalStatus: string; // pending | accepted | rejected
  trackingId?: string | null;
  courier?: string | null;
  createdAt: string;
  user: { id: string; name: string; email: string };
  items: AdminOrderItem[];
};

export type Invoice = {
  id: string;
  number: string;
  orderId: string;
  userId: string;
  subtotal: number;
  taxRate: number;
  cgst: number;
  sgst: number;
  total: number;
  status: string; // paid | due | refunded
  issuedAt: string;
};

export type ComplaintPriority = "low" | "medium" | "high" | "urgent";
export type ComplaintStatus = "open" | "in_progress" | "resolved" | "closed";
export type Complaint = {
  id: string;
  userId: string;
  orderId?: string | null;
  subject: string;
  message: string;
  category: string;
  priority: ComplaintPriority;
  status: ComplaintStatus;
  response?: string | null;
  /** What the complaint is about, as distinct from who answers it. */
  scope?: "general" | "order" | "product" | "seller" | "platform";
  productId?: string | null;
  /** Present when scope=product, so the queue can show the item. */
  /** `image` is the lead photo the API resolves; emoji is the fallback tile. */
  product?: {
    id: string;
    title: string;
    emoji: string;
    image: string | null;
    sellerId: string | null;
  } | null;
  sellerId?: string | null;
  target?: "admin" | "seller";
  createdAt: string;
  updatedAt: string;
};

// ── Returns and replacements ──
export type ReturnStatus =
  | "requested"
  | "approved"
  | "rejected"
  | "in_transit"
  | "received"
  | "refunded"
  | "replaced"
  | "cancelled";

export type ReturnEvent = {
  id: string;
  actorRole: string;
  actorName: string;
  status: string;
  note: string | null;
  createdAt: string;
};

export type ReturnRequest = {
  id: string;
  userId: string;
  orderId: string;
  orderItemId: string;
  productId: string;
  sellerId: string | null;
  type: "return" | "replacement";
  reason: string;
  status: ReturnStatus;
  note: string | null;
  windowEndsAt: string | null;
  policyDays: number | null;
  decidedAt: string | null;
  decisionNote: string | null;
  refundedAt: string | null;
  refundAmount: number | null;
  createdAt: string;
  product: { id: string; title: string; emoji: string; images: string } | null;
  events: ReturnEvent[];
};

export type ReturnsPolicy = {
  returnWindowDays: number;
  replacementWindowDays: number;
  nonReturnableCategories: string[];
  alwaysAcceptedReasons: string[];
};
export type ComplaintStats = { open: number; inProgress: number; resolved: number; urgent: number };

export type ScheduledItem = {
  id: string;
  kind: "banner" | "coupon";
  label: string;
  active: boolean;
  startsAt?: string | null;
  endsAt?: string | null;
  phase: "active" | "upcoming" | "expired";
};
export type ControlCenter = {
  counts: Record<string, number>;
  scheduled: ScheduledItem[];
};

export type ReviewStatus = "pending" | "approved" | "rejected";

export type ModerationReview = {
  id: string;
  productTitle: string;
  productSlug: string;
  author: string;
  authorEmail: string;
  rating: number;
  title: string;
  body: string;
  status: ReviewStatus | string;
  flagged: boolean;
  flagReason?: string | null;
  reports: number;
  createdAt: string;
};

export type ModerationStats = {
  pending: number;
  flagged: number;
};

export type AppPlatform = "windows" | "mac" | "android" | "ios";

export type AppRelease = {
  id: string;
  platform: AppPlatform | string;
  version: string;
  channel: string; // stable | beta
  mandatory: boolean;
  notes?: string | null;
  rolloutPct: number;
  createdAt: string;
};

export type UserRow = AdminUser & {
  seller?: { name: string; slug: string } | null;
  _count?: { orders: number };
};

// ════════════════════════════════════════════════════════════════════
//  V2.0 — Advanced commerce ecosystem (admin-facing shapes)
// ════════════════════════════════════════════════════════════════════

// ── Campaigns (advertisement engine) ──
export type CampaignVariant = {
  id: string;
  campaignId: string;
  label: string;
  headline?: string | null;
  image?: string | null;
  ctaLabel?: string | null;
  weight: number;
  impressions: number;
  clicks: number;
  conversions: number;
  revenue: number;
};
export type Campaign = {
  id: string;
  name: string;
  type: string; // hero_banner | flash_sale | festival | category | sponsored_product | brand | video | seasonal | regional | retailer
  bannerType: string; // image | video | banner3d | ai_personalized | dynamic | countdown | festival | collection
  status: string; // draft | pending | approved | rejected | scheduled | active | paused | archived
  headline?: string | null;
  subheadline?: string | null;
  image?: string | null;
  videoUrl?: string | null;
  ctaLabel?: string | null;
  ctaHref: string;
  gradient: string;
  placement: string;
  priority: number;
  regions: string;
  segments: string;
  categories: string;
  devices: string;
  productIds: string;
  sellerId?: string | null;
  brand?: string | null;
  countdownTo?: string | null;
  budget: number;
  abEnabled: boolean;
  impressions: number;
  clicks: number;
  conversions: number;
  revenue: number;
  startsAt?: string | null;
  endsAt?: string | null;
  approvedBy?: string | null;
  rejectReason?: string | null;
  createdAt?: string;
  updatedAt?: string;
  variants?: CampaignVariant[];
};
export type CampaignAnalytics = {
  impressions: number;
  clicks: number;
  conversions: number;
  revenue: number;
  ctr: number;
  conversionRate: number;
  revenuePerImpression: number;
  variants: {
    label: string;
    impressions: number;
    clicks: number;
    conversions: number;
    revenue: number;
    ctr: number;
  }[];
};

// ── Sales ──
export type Sale = {
  id: string;
  name: string;
  slug: string;
  kind: string;
  logo?: string | null;
  banner?: string | null;
  theme: string;
  description?: string | null;
  discountPct: number;
  categories: string;
  productIds: string;
  sellerIds: string;
  regions: string;
  landingHeadline?: string | null;
  landingSub?: string | null;
  status: string;
  active: boolean;
  startsAt?: string | null;
  endsAt?: string | null;
  createdAt?: string;
};

// ── Discounts ──
export type Discount = {
  id: string;
  name: string;
  scope: string;
  type: string; // percent | fixed
  value: number;
  target?: string | null;
  minQty: number;
  maxDiscount?: number | null;
  priority: number;
  stackable: boolean;
  aiOptimized: boolean;
  active: boolean;
  startsAt?: string | null;
  endsAt?: string | null;
  createdAt?: string;
};

// ── Sellers (unified seller/retailer management) ──
export type SellerAdmin = {
  id: string;
  userId: string;
  name: string;
  slug: string;
  categorySlug: string;
  rating: number;
  gstin?: string | null;
  status: string; // pending | approved | rejected | suspended
  tier: string; // bronze | silver | gold | platinum
  commissionPct: number;
  rejectReason?: string | null;
  suspendReason?: string | null;
  suspendedUntil?: string | null;
  chatEnabled?: boolean;
  email?: string | null;
  phone?: string | null;
  description?: string | null;
  logo?: string | null;
  banner?: string | null;
  region?: string | null;
  addressLine?: string | null;
  city?: string | null;
  state?: string | null;
  pincode?: string | null;
  pan?: string | null;
  website?: string | null;
  bankName?: string | null;
  bankAccount?: string | null;
  ifsc?: string | null;
  createdAt?: string;
  _count?: { products: number; orders: number };
};
export type SellerProductRow = {
  id: string;
  title: string;
  price: number;
  mrp: number;
  stock: number;
  inStock: boolean;
  createdAt?: string;
};
export type SellerMessage = {
  id: string;
  sellerId: string;
  sender: "admin" | "seller" | string;
  kind: "message" | "notice" | string;
  body: string;
  readByAdmin: boolean;
  readBySeller: boolean;
  createdAt: string;
};
export type SellerDashboard = {
  seller?: { id: string; name: string } | null;
  revenue: number;
  totalProducts: number;
  activeProducts: number;
  lowStock: number;
  avgPrice: number;
  inventoryValue: number;
  pendingOrders: number;
  totalOrders: number;
  topProducts: { id: string; title: string; price: number; ratingCount: number }[];
  insights: string[];
};

// ── Scheduler ──
export type ScheduledJob = {
  id: string;
  name: string;
  kind: string;
  refId?: string | null;
  action: string;
  runAt: string;
  recurrence: string;
  status: string;
  payload?: Record<string, unknown>;
  lastRunAt?: string | null;
  createdAt?: string;
  phase?: string;
};
export type SchedulerCalendar = {
  days: { date: string; jobs: ScheduledJob[] }[];
  upcoming: ScheduledJob[];
  counts: Record<string, number>;
};

// ── Database control center ──
export type DbOverview = {
  tables: { name: string; rows: number }[];
  totalTables: number;
  totalRows: number;
  provider: string;
  databaseFile: string;
};
export type DbHealth = {
  status: string;
  latencyMs: number;
  connection: string;
  checks: { name: string; ok: boolean; detail?: string }[];
};
export type DbBackup = {
  id: string;
  label: string;
  sizeKb: number;
  tables: number;
  rows: number;
  status: string;
  createdAt: string;
};
export type DbMetrics = {
  queriesPerMin: number;
  storageUsedKb: number;
  replicationLagMs: number;
  connections: number;
  cacheHitRate: number;
};

// ── AI Operating System ──
export type AiModuleInfo = {
  key: string;
  label: string;
  description: string;
  icon: string;
  status: string;
  runs: number;
  metric: string;
};
export type AiInsight = {
  id: string;
  module: string;
  title: string;
  body: string;
  severity: string;
  metric?: string | null;
  createdAt?: string;
};
export type AiJob = {
  id: string;
  module: string;
  prompt?: string | null;
  status: string;
  result?: string | null;
  createdAt?: string;
};

// ── Executive dashboard ──
export type ExecutiveOverview = {
  revenue: { total: number; today: number; month: number; year: number };
  orders: { today: number; pending: number; total: number };
  users: { active: number; total: number };
  retailers: { active: number; total: number };
  sellers: { total: number };
  returnsToday: number;
  refundsToday: number;
  topCategories: { name: string; count: number }[];
  topProducts: { title: string; rating: number; ratingCount: number }[];
  topCampaigns: { name: string; clicks: number; conversions: number }[];
  topCoupons: { code: string; usedCount: number }[];
  fraudAlerts: number;
  securityAlerts: number;
  systemHealth: { api: string; db: string; uptime: number | string };
};
export type ActivityItem = { type: string; label: string; at: string };
export type RevenuePoint = { date: string; revenue: number; orders: number };

// ── Enterprise SOC / AIOPS / threat response ──
export type AgentSnapshot = {
  key: string;
  label: string;
  status: "healthy" | "degraded" | "critical";
  healthScore: number;
  metrics: Record<string, number | string>;
  summary: string;
  updatedAt: string;
};
export type SystemMetrics = {
  cpuCount: number;
  loadAvg1: number;
  memTotal: number;
  memFree: number;
  memUsedPct: number;
  rssMb: number;
  heapUsedMb: number;
  uptimeSec: number;
  eventLoopLagMs: number;
  storage: { dbFileMb: number } & Record<string, number>;
};
export type SocTick = { agents: AgentSnapshot[]; system: SystemMetrics; at: string };
export type LogEntry = {
  ts: number;
  level: "info" | "warn" | "error";
  source: string;
  message: string;
};
export type SeriesPoint = { ts: number; score: number; status: string; agent?: string };
export type DefenseStateView = { threatLevel: number; emergencyMode: boolean };
export type BlockedIpRow = {
  id: string;
  ip: string;
  reason: string;
  level: number;
  source: string;
  region?: string | null;
  expiresAt?: string | null;
  createdAt: string;
};
export type ThreatEventRow = {
  id: string;
  kind: string;
  level: number;
  ip?: string | null;
  path?: string | null;
  action: string;
  createdAt: string;
};
export type SecurityIncidentRow = {
  id: string;
  title: string;
  level: number;
  status: string;
  summary: string;
  eventCount: number;
  openedAt: string;
  resolvedAt?: string | null;
};
export type ThreatOverview = {
  state: DefenseStateView;
  blockedCount: number;
  openIncidents: number;
  events24h: { kind: string; count: number }[];
  recentEvents: ThreatEventRow[];
  blocked: BlockedIpRow[];
};

// ── Advanced invoice document ──
export type InvoiceFull = Invoice & {
  barcode: string;
  qrPayload: string;
  customer: { name: string; email: string; phone?: string | null };
  billingAddress?: Record<string, unknown> | null;
  shippingAddress?: Record<string, unknown> | null;
  company: Record<string, unknown>;
  items: { title: string; qty: number; price: number; lineTotal: number }[];
  deliveryCharge: number;
  discountTotal: number;
  paymentDetails: { method: string; status: string };
  taxBreakdown: {
    taxableValue: number;
    taxRate: number;
    cgst: number;
    sgst: number;
    totalTax: number;
  };
};

// ── Staff RBAC ──

export type MyPermissions = {
  isStaff: boolean;
  roleKey: string | null;
  /** A legacy admin with no staff profile — sees every page. */
  unrestricted: boolean;
  mustChangePassword: boolean;
  suspended: boolean;
  permissions: string[];
};

export type PermissionDef = {
  id: string;
  key: string;
  resource: string;
  action: string;
  description: string | null;
};

export type StaffRole = {
  id: string;
  key: string;
  name: string;
  description: string | null;
  isSystem: boolean;
  staffCount: number;
  permissions: string[];
};

export type StaffMember = {
  id: string;
  userId: string;
  employeeId: string;
  name: string;
  email: string;
  department: string | null;
  role: { id: string; key: string; name: string };
  status: string;
  mustChangePassword: boolean;
  twoFactorEnabled: boolean;
  twoFactorRequiredBy: string | null;
  lastActiveAt: string | null;
  createdAt: string;
};

/** Returned once, at provisioning — the temporary password is never recoverable. */
export type ProvisionedStaff = {
  userId: string;
  employeeId: string;
  email: string;
  role: { id: string; key: string; name: string };
  temporaryPassword: string;
  twoFactorRequiredBy: string;
  notice: string;
};

// ── Analytics ──

export type DayBucket = { date: string; revenue: number; orders: number };

export type AnalyticsRevenue = {
  gmv: number;
  /** What the platform keeps: commission + per-order fee. */
  net: number;
  orders: number;
  aov: number;
  customers: number;
  /** Null where the prior period was zero — no meaningful percentage exists. */
  deltas: {
    gmv: number | null;
    orders: number | null;
    aov: number | null;
    customers: number | null;
  };
  series: DayBucket[];
};

export type FunnelStep = { step: string; count: number; ratePct: number | null };

export type AnalyticsBreakdownRow = {
  key: string;
  label: string;
  revenue: number;
  orders: number;
  units: number;
};

export type AnalyticsPerformance = {
  categories: AnalyticsBreakdownRow[];
  brands: AnalyticsBreakdownRow[];
  sellers: AnalyticsBreakdownRow[];
  products: AnalyticsBreakdownRow[];
};

export type AnalyticsPayments = {
  attempts: number;
  succeeded: number;
  failed: number;
  /** Intents left at `created` — the shopper walked away, distinct from a decline. */
  abandoned: number;
  successRatePct: number | null;
  byMethod: { method: string; attempts: number; succeeded: number; successRatePct: number | null }[];
  byProvider: { provider: string; attempts: number }[];
};

export type AnalyticsInventory = {
  total: number;
  outOfStock: number;
  lowStock: number;
  noImagery: number;
  unpriced: number;
  lowest: { id: string; title: string; stock: number; categorySlug: string }[];
};

export type AnalyticsSupport = {
  total: number;
  open: number;
  inProgress: number;
  resolved: number;
  urgent: number;
  avgResolutionHours: number | null;
  avgResolutionCaveat: string;
  byCategory: { key: string; count: number }[];
  byTarget: { key: string; count: number }[];
};

export type AnalyticsCohorts = {
  periods: number;
  /** `retention[n]` is null when month n hasn't elapsed for that cohort yet. */
  rows: { cohort: string; customers: number; retention: (number | null)[] }[];
};

export type AnalyticsOverview = {
  range: { from: string; to: string };
  revenue: AnalyticsRevenue;
  funnel: { steps: FunnelStep[]; note: string };
  payments: AnalyticsPayments;
  inventory: AnalyticsInventory;
  support: AnalyticsSupport;
  performance: AnalyticsPerformance;
};

// ── Database Center: table browser ──

export type DbTableSummary = {
  model: string;
  label: string;
  accessor: string;
  columns: number;
  /** Columns withheld for security — surfaced so their absence is explicable. */
  redactedColumns: string[];
};

export type DbFilterOp =
  | "equals" | "not" | "contains" | "startsWith" | "endsWith"
  | "gt" | "gte" | "lt" | "lte" | "in" | "isNull" | "isNotNull";

export type DbColumn = {
  name: string;
  type: string;
  required: boolean;
  filterable: boolean;
  searchable: boolean;
  /** Hidden by default in the grid — large blobs like embeddings. */
  bulky: boolean;
  operators: DbFilterOp[];
};

export type DbTableSchema = {
  model: string;
  label: string;
  defaultSort: { field: string; direction: "asc" | "desc" } | null;
  relations: { name: string; type: string; list: boolean }[];
  columns: DbColumn[];
};

export type DbFilter = { field: string; op: DbFilterOp; value?: string };

export type DbRowsPage = {
  model: string;
  total: number;
  page: number;
  pageSize: number;
  columns: string[];
  rows: Record<string, unknown>[];
  /** Filters the server rejected — shown rather than silently ignored. */
  droppedFilters: DbFilter[];
};

/** Non-secret platform config the storefront and admin both read. */
export type PublicSettings = {
  platformFee: { enabled: boolean; amount: number };
  deliveryFee: { enabled: boolean; amount: number; freeAbove: number };
  subscriptionsEnabled: boolean;
  aiGatingEnabled: boolean;
  /** Storefront origin, from the root .env — used by the preview pane. */
  webUrl: string;
};

// ── Bug reports ──
export type BugStatus = "new" | "triaged" | "in_progress" | "resolved" | "wont_fix" | "duplicate";

export type BugReportRow = {
  id: string;
  title: string;
  description: string;
  steps: string | null;
  expected: string | null;
  actual: string | null;
  severity: string;
  area: string;
  status: BugStatus;
  /** Auto-captured by the reporter widget, so triage does not have to ask. */
  url: string | null;
  userAgent: string | null;
  viewport: string | null;
  appVersion: string | null;
  consoleLog: unknown[];
  screenshotKey: string | null;
  resolution: string | null;
  duplicateOf: string | null;
  reporter: { name: string; email: string } | null;
  createdAt: string;
  updatedAt: string;
};

export type BugStats = {
  total: number;
  /** new + triaged + in_progress — anything still needing attention. */
  open: number;
  /** Critical severity, not yet resolved/won't-fix/duplicate. */
  critical: number;
};

// ── Complaint threads ──
export type ComplaintMessage = {
  id: string;
  authorRole: "customer" | "seller" | "admin" | "system";
  authorName: string;
  body: string;
  isSystem: boolean;
  isInternal: boolean;
  createdAt: string;
};

export type ComplaintThread = {
  complaint: Complaint & {
    slaDueAt?: string | null;
    firstResponseAt?: string | null;
    escalatedAt?: string | null;
    escalatedReason?: string | null;
    reopenCount?: number;
    sla?: { state: string; hoursRemaining?: number } | null;
  };
  messages: ComplaintMessage[];
};
