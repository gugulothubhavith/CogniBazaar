/**
 * The permission catalogue — the complete set of things staff can be allowed
 * to do, and the job-function roles composed from them.
 *
 * Declared in code rather than seeded blindly into the database so that a
 * permission a controller checks for can never be missing: `syncCatalog()`
 * upserts this list on boot, and `PermissionsGuard` refuses any key that isn't
 * here (a typo in `@RequirePermissions` fails loudly instead of silently
 * granting access to nobody, or worse, being forgotten).
 */

export type PermissionAction = "read" | "write" | "approve" | "export" | "delete";

export type PermissionDef = {
  key: string;
  resource: string;
  action: PermissionAction;
  description: string;
};

/** Build the canonical `resource:action` key. */
export const permKey = (resource: string, action: PermissionAction) => `${resource}:${action}`;

function def(
  resource: string,
  action: PermissionAction,
  description: string,
): PermissionDef {
  return { key: permKey(resource, action), resource, action, description };
}

export const PERMISSIONS: PermissionDef[] = [
  // ── Commerce ──
  def("orders", "read", "View orders, line items and fulfilment status"),
  def("orders", "write", "Advance order status and edit fulfilment details"),
  def("orders", "export", "Export order data as CSV"),
  def("refunds", "write", "Issue refunds and credit notes"),
  def("refunds", "approve", "Approve refunds above the auto-approve threshold"),

  // ── Catalogue ──
  def("products", "read", "View the product catalogue"),
  def("products", "write", "Create and edit products, categories and collections"),
  def("products", "delete", "Remove products from the catalogue"),
  def("moderation", "read", "View the review and content moderation queue"),
  def("moderation", "write", "Approve, reject or remove user-generated content"),

  // ── Sellers ──
  def("sellers", "read", "View seller accounts and their documents"),
  def("sellers", "write", "Edit seller profiles, commission and limits"),
  def("sellers", "approve", "Approve or reject seller onboarding applications"),
  def("payouts", "read", "View seller payouts and settlement ledgers"),
  def("payouts", "write", "Release, hold or adjust seller payouts"),

  // ── Customers & support ──
  def("users", "read", "View customer accounts"),
  def("users", "write", "Edit, suspend or restore customer accounts"),
  def("support", "read", "View complaints and support threads"),
  def("support", "write", "Reply to, escalate and resolve complaints"),

  // ── Growth ──
  def("marketing", "read", "View ads, banners, campaigns and sales"),
  def("marketing", "write", "Create and edit ads, banners, campaigns and sales"),
  def("coupons", "read", "View coupons and discounts"),
  def("coupons", "write", "Create and edit coupons and discounts"),

  // ── Money & reporting ──
  def("finance", "read", "View revenue, commission and settlement reporting"),
  def("analytics", "read", "View the analytics dashboards"),
  def("analytics", "export", "Export analytics datasets"),

  // ── Platform operations ──
  def("settings", "read", "View platform settings and company identity"),
  def("settings", "write", "Change platform settings, fees and company identity"),
  def("flags", "write", "Toggle feature flags and kill switches"),
  def("database", "read", "Browse database tables in the Database Center"),
  def("database", "export", "Export database rows as CSV"),
  def("database", "write", "Edit database rows directly"),

  // ── Security & staff ──
  def("security", "read", "View threat events, incidents and the SOC"),
  def("security", "write", "Block IPs, resolve incidents and change defences"),
  def("audit", "read", "Read the audit log"),
  def("staff", "read", "View staff accounts and their roles"),
  def("staff", "write", "Provision, suspend and re-role staff accounts"),
  def("roles", "write", "Create roles and change which permissions they hold"),
];

export const PERMISSION_KEYS: ReadonlySet<string> = new Set(PERMISSIONS.map((p) => p.key));

export type RoleDef = {
  key: string;
  name: string;
  description: string;
  permissions: string[];
};

/**
 * Job-function roles.
 *
 * Each is the least privilege that lets somebody actually do that job — a
 * support agent can act on a complaint and read the order behind it, but cannot
 * touch pricing; finance can see the money and release payouts but cannot edit
 * the catalogue.
 */
export const SYSTEM_ROLES: RoleDef[] = [
  {
    key: "super_admin",
    name: "Super Admin",
    description: "Unrestricted access, including staff provisioning and role design.",
    permissions: PERMISSIONS.map((p) => p.key),
  },
  {
    key: "support_agent",
    name: "Support Agent",
    description: "Handles customer complaints and order queries.",
    permissions: [
      "support:read",
      "support:write",
      "orders:read",
      "users:read",
      "products:read",
      "sellers:read",
    ],
  },
  {
    key: "catalogue_manager",
    name: "Catalogue Manager",
    description: "Owns product data, categories and content moderation.",
    permissions: [
      "products:read",
      "products:write",
      "products:delete",
      "moderation:read",
      "moderation:write",
      "sellers:read",
      "analytics:read",
    ],
  },
  {
    key: "finance",
    name: "Finance",
    description: "Revenue reporting, refunds and seller settlements.",
    permissions: [
      "finance:read",
      "payouts:read",
      "payouts:write",
      "refunds:write",
      "refunds:approve",
      "orders:read",
      "orders:export",
      "analytics:read",
      "analytics:export",
      "sellers:read",
    ],
  },
  {
    key: "logistics",
    name: "Logistics",
    description: "Fulfilment, shipments and delivery exceptions.",
    permissions: ["orders:read", "orders:write", "orders:export", "sellers:read", "support:read"],
  },
  {
    key: "marketing",
    name: "Marketing",
    description: "Campaigns, ads, banners, sales and coupons.",
    permissions: [
      "marketing:read",
      "marketing:write",
      "coupons:read",
      "coupons:write",
      "products:read",
      "analytics:read",
    ],
  },
  {
    key: "security_analyst",
    name: "Security Analyst",
    description: "Threat monitoring, incident response and the audit trail.",
    permissions: ["security:read", "security:write", "audit:read", "users:read", "flags:write"],
  },
  {
    key: "read_only_auditor",
    name: "Read-Only Auditor",
    description: "Can see everything, can change nothing.",
    permissions: PERMISSIONS.filter((p) => p.action === "read" || p.action === "export").map(
      (p) => p.key,
    ),
  },
];

/** Roles that must always exist; `StaffService` refuses to delete these. */
export const SYSTEM_ROLE_KEYS: ReadonlySet<string> = new Set(SYSTEM_ROLES.map((r) => r.key));
