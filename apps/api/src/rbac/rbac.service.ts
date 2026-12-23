import { Injectable, Logger, type OnModuleInit } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import {
  PERMISSIONS,
  PERMISSION_KEYS,
  SYSTEM_ROLES,
  SYSTEM_ROLE_KEYS,
} from "./permissions.catalog";

/** How long a resolved permission set is trusted before being re-read. */
const CACHE_TTL_MS = 30_000;

type CacheEntry = { permissions: ReadonlySet<string>; expiresAt: number };

/** What the guard needs to know about a staff member to make a decision. */
export type StaffAccess = {
  isStaff: boolean;
  permissions: ReadonlySet<string>;
  mustChangePassword: boolean;
  suspended: boolean;
  roleKey: string | null;
};

const NO_ACCESS: StaffAccess = {
  isStaff: false,
  permissions: new Set(),
  mustChangePassword: false,
  suspended: false,
  roleKey: null,
};

@Injectable()
export class RbacService implements OnModuleInit {
  private readonly log = new Logger("RbacService");

  /**
   * Per-user permission cache.
   *
   * Every guarded request would otherwise cost two joins. The TTL is short and
   * `invalidate()` is called on any role or staff mutation, so a revoked
   * permission takes effect immediately rather than after it expires.
   */
  private readonly cache = new Map<string, CacheEntry>();

  constructor(private readonly prisma: PrismaService) {}

  async onModuleInit() {
    try {
      await this.syncCatalog();
    } catch (err) {
      // A failed sync must not stop the API booting: existing rows still work,
      // and the only loss is that a newly added permission is missing until the
      // next boot. Logged loudly because it needs fixing.
      this.log.error(`Permission catalogue sync failed: ${String(err)}`);
    }
  }

  /**
   * Reconcile the database with the catalogue declared in code.
   *
   * Additive by design — permissions and roles are upserted, never deleted.
   * Removing a permission from `PERMISSIONS` leaves the row behind rather than
   * silently stripping it from every role that references it.
   */
  async syncCatalog(): Promise<{ permissions: number; roles: number }> {
    for (const p of PERMISSIONS) {
      await this.prisma.permission.upsert({
        where: { key: p.key },
        update: { resource: p.resource, action: p.action, description: p.description },
        create: p,
      });
    }

    const allPermissions = await this.prisma.permission.findMany({ select: { id: true, key: true } });
    const idByKey = new Map(allPermissions.map((p) => [p.key, p.id]));

    for (const r of SYSTEM_ROLES) {
      const role = await this.prisma.staffRole.upsert({
        where: { key: r.key },
        update: { name: r.name, description: r.description, isSystem: true },
        create: { key: r.key, name: r.name, description: r.description, isSystem: true },
      });

      // Grant any permission the role should hold but doesn't yet. Existing
      // grants are left alone so an operator's deliberate tightening of a
      // system role isn't undone on every restart.
      const existing = await this.prisma.staffRolePermission.findMany({
        where: { roleId: role.id },
        select: { permissionId: true },
      });
      const held = new Set(existing.map((e) => e.permissionId));
      const missing = r.permissions
        .map((key) => idByKey.get(key))
        .filter((id): id is string => Boolean(id) && !held.has(id as string));

      if (missing.length > 0) {
        await this.prisma.staffRolePermission.createMany({
          data: missing.map((permissionId) => ({ roleId: role.id, permissionId })),
          skipDuplicates: true,
        });
      }
    }

    this.log.log(`RBAC catalogue synced: ${PERMISSIONS.length} permissions, ${SYSTEM_ROLES.length} roles`);
    return { permissions: PERMISSIONS.length, roles: SYSTEM_ROLES.length };
  }

  /** Drop a user's cached permissions (call after any role or staff change). */
  invalidate(userId?: string) {
    if (userId) this.cache.delete(userId);
    else this.cache.clear();
  }

  /** Resolve what a user may do, reading through the short-lived cache. */
  async accessFor(userId: string): Promise<StaffAccess> {
    const hit = this.cache.get(userId);
    if (hit && hit.expiresAt > Date.now()) {
      // The cache only stores the permission set; the flags below are cheap to
      // recompute and safety-critical, so they are never served stale.
      const fresh = await this.loadFlags(userId);
      return { ...fresh, permissions: hit.permissions };
    }

    const profile = await this.prisma.staffProfile.findUnique({
      where: { userId },
      include: { role: { include: { permissions: { include: { permission: true } } } } },
    });
    if (!profile) return NO_ACCESS;

    const permissions = new Set(profile.role.permissions.map((rp) => rp.permission.key));
    this.cache.set(userId, { permissions, expiresAt: Date.now() + CACHE_TTL_MS });

    return {
      isStaff: true,
      permissions,
      mustChangePassword: profile.mustChangePassword,
      suspended: profile.suspendedAt !== null,
      roleKey: profile.role.key,
    };
  }

  private async loadFlags(userId: string): Promise<StaffAccess> {
    const profile = await this.prisma.staffProfile.findUnique({
      where: { userId },
      select: {
        mustChangePassword: true,
        suspendedAt: true,
        role: { select: { key: true } },
      },
    });
    if (!profile) return NO_ACCESS;
    return {
      isStaff: true,
      permissions: new Set(),
      mustChangePassword: profile.mustChangePassword,
      suspended: profile.suspendedAt !== null,
      roleKey: profile.role.key,
    };
  }

  /**
   * Does this user hold every one of these permissions?
   *
   * The legacy `admin` role predates staff profiles, and the bootstrap admin has
   * no profile at all, so an admin without one is treated as a super admin —
   * otherwise the first deploy of this feature would lock everybody out of the
   * control plane, including the person who has to fix it.
   */
  async can(user: { sub: string; role: string }, required: string[]): Promise<boolean> {
    if (required.length === 0) return true;

    const access = await this.accessFor(user.sub);
    if (!access.isStaff) return user.role === "admin";
    if (access.suspended) return false;

    return required.every((key) => access.permissions.has(key));
  }

  /** Every permission the catalogue knows about, for the admin role editor. */
  listCatalog() {
    return this.prisma.permission.findMany({ orderBy: [{ resource: "asc" }, { action: "asc" }] });
  }

  /** Roles with their permission keys, for the admin role editor. */
  async listRoles() {
    const roles = await this.prisma.staffRole.findMany({
      include: {
        permissions: { include: { permission: { select: { key: true } } } },
        _count: { select: { staff: true } },
      },
      orderBy: { name: "asc" },
    });
    return roles.map((r) => ({
      id: r.id,
      key: r.key,
      name: r.name,
      description: r.description,
      isSystem: r.isSystem,
      staffCount: r._count.staff,
      permissions: r.permissions.map((p) => p.permission.key).sort(),
    }));
  }

  /** Reject unknown keys so a typo can't quietly create a permission nobody holds. */
  assertKnownPermissions(keys: string[]): string[] {
    return keys.filter((k) => !PERMISSION_KEYS.has(k));
  }

  isSystemRoleKey(key: string): boolean {
    return SYSTEM_ROLE_KEYS.has(key);
  }
}
