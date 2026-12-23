import {
  BarChart3,
  Bell,
  Boxes,
  BrainCircuit,
  Building2,
  CalendarClock,
  CreditCard,
  Database,
  FolderTree,
  GalleryHorizontalEnd,
  Gauge,
  Image,
  LayoutDashboard,
  LifeBuoy,
  type LucideIcon,
  Megaphone,
  MonitorSmartphone,
  Percent,
  Receipt,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Store,
  TicketPercent,
  ToggleRight,
  Truck,
  Users,
  RotateCcw,
  Bug,
} from "lucide-react";

export type NavItem = {
  to: string;
  label: string;
  icon: LucideIcon;
  group:
    | "Overview"
    | "Growth & promotions"
    | "Storefront control"
    | "Catalog"
    | "People"
    | "Operations";
  badge?: string;
  /**
   * Permission a staff member must hold for this page to appear.
   * Omitted means everyone with control-plane access sees it (the dashboard).
   * Hiding the link is a courtesy, not the control — the API enforces it.
   */
  permission?: string;
};

export const NAV: NavItem[] = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, group: "Overview" },
  { to: "/executive", label: "Executive", icon: Gauge, group: "Overview", badge: "live" , permission: "analytics:read" },
  {
    to: "/analytics",
    label: "Analytics",
    icon: BarChart3,
    group: "Overview",
    badge: "deep",
    permission: "analytics:read",
  },
  {
    to: "/soc",
    label: "SOC · Command Center",
    icon: ShieldAlert,
    group: "Overview",
    badge: "live",
    permission: "security:read",
  },
  { to: "/control-center", label: "Control Center", icon: Boxes, group: "Overview" , permission: "settings:read" },
  // ── Growth & promotions (V2.0) ──
  {
    to: "/campaigns",
    label: "Campaigns",
    icon: Megaphone,
    group: "Growth & promotions",
    badge: "10 types",
    permission: "marketing:read",
  },
  { to: "/sales", label: "Sales", icon: Sparkles, group: "Growth & promotions" , permission: "marketing:read" },
  { to: "/coupons", label: "Coupons", icon: TicketPercent, group: "Growth & promotions" , permission: "coupons:read" },
  { to: "/discounts", label: "Discounts", icon: Percent, group: "Growth & promotions" , permission: "coupons:read" },
  {
    to: "/subscriptions",
    label: "Subscriptions",
    icon: CreditCard,
    group: "Growth & promotions",
    badge: "plans",
    permission: "finance:read",
  },
  // ── Storefront control ──
  { to: "/ads", label: "Advertisements", icon: Image, group: "Storefront control", badge: "8-col" , permission: "marketing:read" },
  { to: "/banners", label: "Banners", icon: GalleryHorizontalEnd, group: "Storefront control" , permission: "marketing:read" },
  { to: "/notifications", label: "Notifications", icon: Bell, group: "Storefront control" , permission: "support:read" },
  { to: "/support", label: "Support", icon: LifeBuoy, group: "Storefront control" , permission: "support:read" },
  { to: "/returns", label: "Returns", icon: RotateCcw, group: "Storefront control" , permission: "support:read" },
  { to: "/bugs", label: "Bug Reports", icon: Bug, group: "Storefront control" , permission: "support:read" },
  { to: "/moderation", label: "Moderation", icon: ShieldAlert, group: "Storefront control" , permission: "moderation:read" },
  { to: "/flags", label: "Feature Flags", icon: ToggleRight, group: "Storefront control" , permission: "flags:write" },
  { to: "/releases", label: "App Releases", icon: MonitorSmartphone, group: "Storefront control" , permission: "settings:read" },
  // ── Catalog ──
  { to: "/products", label: "Products", icon: Boxes, group: "Catalog" , permission: "products:read" },
  { to: "/categories", label: "Categories", icon: FolderTree, group: "Catalog" , permission: "products:read" },
  // ── People ──
  { to: "/sellers", label: "Sellers", icon: Store, group: "People", badge: "approve" , permission: "sellers:read" },
  { to: "/users", label: "Users", icon: Users, group: "People" , permission: "users:read" },
  {
    to: "/staff",
    label: "Staff & Roles",
    icon: ShieldCheck,
    group: "People",
    badge: "RBAC",
    permission: "staff:read",
  },
  // ── Operations (V2.0) ──
  {
    to: "/company",
    label: "Company & Legal Identity",
    icon: Building2,
    group: "Operations",
    badge: "identity",
    permission: "settings:read",
  },
  {
    to: "/platform",
    label: "Platform & Fees",
    icon: SlidersHorizontal,
    group: "Operations",
    badge: "money",
    permission: "settings:read",
  },
  { to: "/orders", label: "Orders", icon: Truck, group: "Operations", badge: "fulfil" , permission: "orders:read" },
  { to: "/invoices", label: "Invoices", icon: Receipt, group: "Operations" , permission: "finance:read" },
  { to: "/scheduler", label: "Scheduler", icon: CalendarClock, group: "Operations" , permission: "settings:read" },
  {
    to: "/ai-os",
    label: "AI Operating System",
    icon: BrainCircuit,
    group: "Operations",
    badge: "18",
    permission: "settings:read",
  },
  { to: "/database", label: "Database Center", icon: Database, group: "Operations" , permission: "database:read" },
];

export const NAV_GROUPS = [
  "Overview",
  "Growth & promotions",
  "Storefront control",
  "Catalog",
  "People",
  "Operations",
] as const;
