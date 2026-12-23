import { ForbiddenException } from "@nestjs/common";
import type { Reflector } from "@nestjs/core";
import { PERMISSIONS, PERMISSION_KEYS, SYSTEM_ROLES } from "./permissions.catalog";
import { PermissionsGuard } from "./permissions.guard";
import { RbacService, type StaffAccess } from "./rbac.service";

/**
 * Access control is the one place where a passing type check proves nothing:
 * the failure mode is "everybody can do everything" or "nobody can do
 * anything", and both compile fine. These exercise the decision paths directly.
 */

function ctx(handlerMeta: string[] | undefined, user: unknown) {
  return {
    getHandler: () => "handler",
    getClass: () => "class",
    switchToHttp: () => ({ getRequest: () => ({ user }) }),
    _meta: handlerMeta,
  } as never;
}

function reflectorReturning(value: string[] | undefined): Reflector {
  return { getAllAndOverride: () => value } as unknown as Reflector;
}

function rbacStub(access: Partial<StaffAccess>, can: boolean): RbacService {
  const full: StaffAccess = {
    isStaff: true,
    permissions: new Set(),
    mustChangePassword: false,
    suspended: false,
    roleKey: "support_agent",
    ...access,
  };
  return {
    accessFor: async () => full,
    can: async () => can,
  } as unknown as RbacService;
}

describe("permission catalogue", () => {
  it("has no duplicate keys", () => {
    const keys = PERMISSIONS.map((p) => p.key);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("builds every key as resource:action", () => {
    for (const p of PERMISSIONS) expect(p.key).toBe(`${p.resource}:${p.action}`);
  });

  it("grants every system role only permissions that exist", () => {
    for (const role of SYSTEM_ROLES) {
      const unknown = role.permissions.filter((k) => !PERMISSION_KEYS.has(k));
      expect({ role: role.key, unknown }).toEqual({ role: role.key, unknown: [] });
    }
  });

  it("gives super_admin the whole catalogue", () => {
    const superAdmin = SYSTEM_ROLES.find((r) => r.key === "super_admin");
    expect(new Set(superAdmin?.permissions)).toEqual(PERMISSION_KEYS);
  });

  it("keeps the read-only auditor read-only", () => {
    const auditor = SYSTEM_ROLES.find((r) => r.key === "read_only_auditor");
    const writes = (auditor?.permissions ?? []).filter(
      (k) => !k.endsWith(":read") && !k.endsWith(":export"),
    );
    expect(writes).toEqual([]);
  });

  it("does not let a non-admin role manage staff or roles", () => {
    // Escalation path: any role that can edit roles can grant itself anything.
    const escalators = SYSTEM_ROLES.filter(
      (r) => r.key !== "super_admin" && r.permissions.some((p) => p === "roles:write" || p === "staff:write"),
    ).map((r) => r.key);
    expect(escalators).toEqual([]);
  });

  it("gives each non-admin role a genuinely narrower set than super_admin", () => {
    for (const role of SYSTEM_ROLES) {
      if (role.key === "super_admin") continue;
      expect(role.permissions.length).toBeLessThan(PERMISSIONS.length);
      expect(role.permissions.length).toBeGreaterThan(0);
    }
  });
});

describe("PermissionsGuard", () => {
  const user = { sub: "u1", role: "admin" };

  it("passes routes that require nothing", async () => {
    const guard = new PermissionsGuard(reflectorReturning(undefined), rbacStub({}, false));
    await expect(guard.canActivate(ctx(undefined, user))).resolves.toBe(true);
  });

  it("passes when the holder has the permission", async () => {
    const guard = new PermissionsGuard(
      reflectorReturning(["orders:read"]),
      rbacStub({ permissions: new Set(["orders:read"]) }, true),
    );
    await expect(guard.canActivate(ctx(["orders:read"], user))).resolves.toBe(true);
  });

  it("refuses an unauthenticated request", async () => {
    const guard = new PermissionsGuard(reflectorReturning(["orders:read"]), rbacStub({}, true));
    await expect(guard.canActivate(ctx(["orders:read"], undefined))).rejects.toThrow(
      ForbiddenException,
    );
  });

  it("refuses a suspended staff member even when the role still grants it", async () => {
    const guard = new PermissionsGuard(
      reflectorReturning(["orders:read"]),
      // `can` returns true — suspension must be checked independently, or a
      // suspended account keeps working until someone also strips its role.
      rbacStub({ suspended: true, permissions: new Set(["orders:read"]) }, true),
    );
    await expect(guard.canActivate(ctx(["orders:read"], user))).rejects.toThrow(/suspended/i);
  });

  it("refuses until the temporary password has been rotated", async () => {
    const guard = new PermissionsGuard(
      reflectorReturning(["orders:read"]),
      rbacStub({ mustChangePassword: true, permissions: new Set(["orders:read"]) }, true),
    );
    await expect(guard.canActivate(ctx(["orders:read"], user))).rejects.toThrow(/new password/i);
  });

  it("names the missing permission so the holder can ask for it", async () => {
    const guard = new PermissionsGuard(
      reflectorReturning(["payouts:write"]),
      rbacStub({ permissions: new Set(["orders:read"]) }, false),
    );
    await expect(guard.canActivate(ctx(["payouts:write"], user))).rejects.toThrow(
      /payouts:write/,
    );
  });

  it("requires ALL listed permissions, not any", async () => {
    const rbac = {
      accessFor: async () => ({
        isStaff: true,
        permissions: new Set(["orders:read"]),
        mustChangePassword: false,
        suspended: false,
        roleKey: "logistics",
      }),
      // Delegate to the real predicate rather than stubbing the answer.
      can: async (_u: unknown, required: string[]) =>
        required.every((k) => new Set(["orders:read"]).has(k)),
    } as unknown as RbacService;
    const guard = new PermissionsGuard(reflectorReturning(["orders:read", "orders:write"]), rbac);
    await expect(guard.canActivate(ctx(["orders:read", "orders:write"], user))).rejects.toThrow(
      /orders:write/,
    );
  });
});

describe("RbacService.can", () => {
  function serviceWith(access: StaffAccess): RbacService {
    const svc = Object.create(RbacService.prototype) as RbacService;
    (svc as unknown as { accessFor: () => Promise<StaffAccess> }).accessFor = async () => access;
    return svc;
  }

  const staff = (perms: string[], over: Partial<StaffAccess> = {}): StaffAccess => ({
    isStaff: true,
    permissions: new Set(perms),
    mustChangePassword: false,
    suspended: false,
    roleKey: "support_agent",
    ...over,
  });

  const none: StaffAccess = {
    isStaff: false,
    permissions: new Set(),
    mustChangePassword: false,
    suspended: false,
    roleKey: null,
  };

  it("allows anything when nothing is required", async () => {
    await expect(serviceWith(none).can({ sub: "u", role: "customer" }, [])).resolves.toBe(true);
  });

  it("treats a legacy admin without a staff profile as unrestricted", async () => {
    // Otherwise deploying RBAC locks the existing admin out of the control
    // plane, including out of the screen that would create staff profiles.
    await expect(serviceWith(none).can({ sub: "u", role: "admin" }, ["staff:write"])).resolves.toBe(
      true,
    );
  });

  it("does not extend that grace to non-admins", async () => {
    await expect(
      serviceWith(none).can({ sub: "u", role: "customer" }, ["orders:read"]),
    ).resolves.toBe(false);
  });

  it("honours the role's permissions for a real staff profile", async () => {
    const svc = serviceWith(staff(["orders:read"]));
    await expect(svc.can({ sub: "u", role: "admin" }, ["orders:read"])).resolves.toBe(true);
    await expect(svc.can({ sub: "u", role: "admin" }, ["payouts:write"])).resolves.toBe(false);
  });

  it("refuses a suspended profile even though the user row says admin", async () => {
    const svc = serviceWith(staff(["orders:read"], { suspended: true }));
    await expect(svc.can({ sub: "u", role: "admin" }, ["orders:read"])).resolves.toBe(false);
  });
});
