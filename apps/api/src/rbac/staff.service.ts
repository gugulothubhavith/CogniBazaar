import { randomBytes, randomInt } from "node:crypto";
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { AuditService } from "../audit/audit.service";
import { PrismaService } from "../prisma/prisma.service";
import { PasswordService } from "../security/password.service";
import { RbacService } from "./rbac.service";
import type { CreateRoleDto, CreateStaffDto, UpdateRoleDto, UpdateStaffDto } from "./dto";

type Actor = { sub: string; email: string; role: string };

/** Days a new staff member has to enrol in 2FA before access is refused. */
const TWO_FACTOR_GRACE_DAYS = 7;

/** Character set for temporary passwords — no 0/O/1/l, which get misread aloud. */
const TEMP_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
const TEMP_SYMBOLS = "!@#$%^&*";

@Injectable()
export class StaffService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly passwords: PasswordService,
    private readonly rbac: RbacService,
    private readonly audit: AuditService,
  ) {}

  // ── Staff accounts ──────────────────────────────────────────────────────────

  async list() {
    const staff = await this.prisma.staffProfile.findMany({
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            status: true,
            twoFactorEnabled: true,
            createdAt: true,
          },
        },
        role: { select: { id: true, key: true, name: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    return staff.map((s) => ({
      id: s.id,
      userId: s.userId,
      employeeId: s.employeeId,
      name: s.user.name,
      email: s.user.email,
      department: s.department,
      role: s.role,
      status: s.suspendedAt ? "suspended" : s.user.status,
      mustChangePassword: s.mustChangePassword,
      twoFactorEnabled: s.user.twoFactorEnabled,
      twoFactorRequiredBy: s.twoFactorRequiredBy,
      lastActiveAt: s.lastActiveAt,
      createdAt: s.createdAt,
    }));
  }

  /**
   * Provision an employee account.
   *
   * Returns the temporary password exactly once, in this response — it is
   * hashed on write and never recoverable afterwards, so an admin who loses it
   * must reset rather than look it up.
   */
  async createStaff(dto: CreateStaffDto, actor: Actor, ip?: string | null) {
    const email = dto.email.trim().toLowerCase();

    const existing = await this.prisma.user.findUnique({
      where: { email },
      select: { id: true, staffProfile: { select: { id: true } } },
    });
    if (existing?.staffProfile) throw new ConflictException("That person is already staff.");

    const role = await this.prisma.staffRole.findUnique({ where: { id: dto.roleId } });
    if (!role) throw new NotFoundException("Unknown role");

    const temporaryPassword = this.generateTemporaryPassword();
    const passwordHash = await this.passwords.hash(temporaryPassword);
    const employeeId = await this.nextEmployeeId();
    const twoFactorRequiredBy = new Date(Date.now() + TWO_FACTOR_GRACE_DAYS * 86_400_000);

    // Promoting an existing customer keeps their id, so their history and any
    // orders they placed stay attached rather than being orphaned.
    const userId = await this.prisma.$transaction(async (tx) => {
      const user = existing
        ? await tx.user.update({
            where: { id: existing.id },
            data: { role: "admin", passwordHash, name: dto.name.trim() },
          })
        : await tx.user.create({
            data: {
              email,
              name: dto.name.trim(),
              passwordHash,
              role: "admin",
              // Provisioned by a trusted admin, so no email round-trip is needed
              // to prove the address; the temporary password is the gate.
              emailVerifiedAt: new Date(),
            },
          });

      await tx.staffProfile.create({
        data: {
          userId: user.id,
          roleId: role.id,
          employeeId,
          department: dto.department?.trim() || null,
          mustChangePassword: true,
          twoFactorRequiredBy,
          createdById: actor.sub,
        },
      });
      return user.id;
    });

    this.rbac.invalidate(userId);
    await this.audit.record({
      actor: { id: actor.sub, email: actor.email, role: actor.role },
      action: "staff.create",
      entity: "StaffProfile",
      entityId: userId,
      summary: `Provisioned ${email} as ${role.name} (${employeeId})`,
      ip,
    });

    return {
      userId,
      employeeId,
      email,
      role: { id: role.id, key: role.key, name: role.name },
      temporaryPassword,
      twoFactorRequiredBy,
      notice: "Share this password over a secure channel. It cannot be shown again.",
    };
  }

  async updateStaff(userId: string, dto: UpdateStaffDto, actor: Actor, ip?: string | null) {
    const profile = await this.prisma.staffProfile.findUnique({ where: { userId } });
    if (!profile) throw new NotFoundException("Staff member not found");

    // An admin who re-roles or suspends themselves can lock the whole team out
    // of staff management, and nobody left would be able to undo it.
    if (userId === actor.sub && (dto.roleId || dto.suspended === true)) {
      throw new BadRequestException("You cannot change your own role or suspend yourself.");
    }

    if (dto.roleId) {
      const role = await this.prisma.staffRole.findUnique({ where: { id: dto.roleId } });
      if (!role) throw new NotFoundException("Unknown role");
    }

    const updated = await this.prisma.staffProfile.update({
      where: { userId },
      data: {
        roleId: dto.roleId ?? undefined,
        department: dto.department !== undefined ? dto.department.trim() || null : undefined,
        suspendedAt:
          dto.suspended === undefined ? undefined : dto.suspended ? new Date() : null,
      },
      include: { role: { select: { name: true } } },
    });

    this.rbac.invalidate(userId);
    await this.audit.record({
      actor: { id: actor.sub, email: actor.email, role: actor.role },
      action: "staff.update",
      entity: "StaffProfile",
      entityId: userId,
      summary: `Updated staff ${updated.employeeId}: role=${updated.role.name}, suspended=${updated.suspendedAt !== null}`,
      ip,
    });
    return { ok: true };
  }

  /** Issue a fresh temporary password and force another rotation. */
  async resetStaffPassword(userId: string, actor: Actor, ip?: string | null) {
    const profile = await this.prisma.staffProfile.findUnique({
      where: { userId },
      include: { user: { select: { email: true } } },
    });
    if (!profile) throw new NotFoundException("Staff member not found");

    const temporaryPassword = this.generateTemporaryPassword();
    await this.prisma.user.update({
      where: { id: userId },
      data: { passwordHash: await this.passwords.hash(temporaryPassword) },
    });
    await this.prisma.staffProfile.update({
      where: { userId },
      data: { mustChangePassword: true },
    });

    // Existing sessions must die with the password, or a compromised session
    // survives the very reset meant to end it.
    await this.prisma.refreshToken.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });

    this.rbac.invalidate(userId);
    await this.audit.record({
      actor: { id: actor.sub, email: actor.email, role: actor.role },
      action: "staff.password_reset",
      entity: "StaffProfile",
      entityId: userId,
      summary: `Reset password for ${profile.user.email} and revoked their sessions`,
      ip,
    });

    return { temporaryPassword, notice: "Sessions revoked. This password cannot be shown again." };
  }

  /**
   * Revoke staff access.
   *
   * The `User` is kept and demoted rather than deleted: staff actions are
   * referenced throughout the audit log, and removing the row would break that
   * trail exactly when it matters most.
   */
  async revokeStaff(userId: string, actor: Actor, ip?: string | null) {
    if (userId === actor.sub) {
      throw new BadRequestException("You cannot revoke your own staff access.");
    }
    const profile = await this.prisma.staffProfile.findUnique({
      where: { userId },
      include: { user: { select: { email: true } } },
    });
    if (!profile) throw new NotFoundException("Staff member not found");

    await this.prisma.$transaction(async (tx) => {
      await tx.staffProfile.delete({ where: { userId } });
      await tx.user.update({ where: { id: userId }, data: { role: "customer" } });
      await tx.refreshToken.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    });

    this.rbac.invalidate(userId);
    await this.audit.record({
      actor: { id: actor.sub, email: actor.email, role: actor.role },
      action: "staff.revoke",
      entity: "StaffProfile",
      entityId: userId,
      summary: `Revoked staff access for ${profile.user.email} (${profile.employeeId})`,
      ip,
    });
    return { ok: true };
  }

  /** Sessions and devices for a staff member, for the security review panel. */
  async sessions(userId: string) {
    const [tokens, logins] = await Promise.all([
      this.prisma.refreshToken.findMany({
        where: { userId },
        orderBy: { createdAt: "desc" },
        take: 20,
      }),
      this.prisma.loginEvent.findMany({
        where: { userId },
        orderBy: { createdAt: "desc" },
        take: 20,
      }),
    ]);
    return {
      activeSessions: tokens.filter((t) => !t.revokedAt && t.expiresAt > new Date()).length,
      // RefreshToken carries no client metadata; IP and user-agent live on
      // LoginEvent, which is what the panel shows alongside these.
      tokens: tokens.map((t) => ({
        id: t.id,
        createdAt: t.createdAt,
        expiresAt: t.expiresAt,
        revokedAt: t.revokedAt,
      })),
      logins,
    };
  }

  // ── Roles ───────────────────────────────────────────────────────────────────

  async createRole(dto: CreateRoleDto, actor: Actor, ip?: string | null) {
    const key = dto.key.trim().toLowerCase().replace(/[^a-z0-9_]+/g, "_");
    if (!key) throw new BadRequestException("Role key must contain letters or digits.");

    const unknown = this.rbac.assertKnownPermissions(dto.permissions);
    if (unknown.length > 0) {
      throw new BadRequestException(`Unknown permission(s): ${unknown.join(", ")}`);
    }
    if (await this.prisma.staffRole.findUnique({ where: { key } })) {
      throw new ConflictException(`A role with key "${key}" already exists.`);
    }

    const permissions = await this.prisma.permission.findMany({
      where: { key: { in: dto.permissions } },
      select: { id: true },
    });
    const role = await this.prisma.staffRole.create({
      data: {
        key,
        name: dto.name.trim(),
        description: dto.description?.trim() || null,
        isSystem: false,
        permissions: { create: permissions.map((p) => ({ permissionId: p.id })) },
      },
    });

    await this.audit.record({
      actor: { id: actor.sub, email: actor.email, role: actor.role },
      action: "role.create",
      entity: "StaffRole",
      entityId: role.id,
      summary: `Created role "${role.name}" with ${permissions.length} permission(s)`,
      ip,
    });
    return { id: role.id, key: role.key };
  }

  async updateRole(id: string, dto: UpdateRoleDto, actor: Actor, ip?: string | null) {
    const role = await this.prisma.staffRole.findUnique({ where: { id } });
    if (!role) throw new NotFoundException("Role not found");

    if (dto.permissions) {
      const unknown = this.rbac.assertKnownPermissions(dto.permissions);
      if (unknown.length > 0) {
        throw new BadRequestException(`Unknown permission(s): ${unknown.join(", ")}`);
      }
      // Stripping staff:write from super_admin leaves nobody able to manage
      // staff, and no way in the UI to put it back.
      if (role.key === "super_admin" && !dto.permissions.includes("staff:write")) {
        throw new BadRequestException(
          "Super Admin must keep staff:write, or nobody can manage staff.",
        );
      }

      const permissions = await this.prisma.permission.findMany({
        where: { key: { in: dto.permissions } },
        select: { id: true },
      });
      await this.prisma.$transaction([
        this.prisma.staffRolePermission.deleteMany({ where: { roleId: id } }),
        this.prisma.staffRolePermission.createMany({
          data: permissions.map((p) => ({ roleId: id, permissionId: p.id })),
          skipDuplicates: true,
        }),
      ]);
    }

    if (dto.name !== undefined || dto.description !== undefined) {
      await this.prisma.staffRole.update({
        where: { id },
        data: {
          name: dto.name?.trim() ?? undefined,
          description: dto.description !== undefined ? dto.description.trim() || null : undefined,
        },
      });
    }

    // Any staff member on this role now has a different permission set.
    this.rbac.invalidate();
    await this.audit.record({
      actor: { id: actor.sub, email: actor.email, role: actor.role },
      action: "role.update",
      entity: "StaffRole",
      entityId: id,
      summary: `Updated role "${role.name}"${dto.permissions ? ` → ${dto.permissions.length} permission(s)` : ""}`,
      ip,
    });
    return { ok: true };
  }

  async deleteRole(id: string, actor: Actor, ip?: string | null) {
    const role = await this.prisma.staffRole.findUnique({
      where: { id },
      include: { _count: { select: { staff: true } } },
    });
    if (!role) throw new NotFoundException("Role not found");
    if (role.isSystem || this.rbac.isSystemRoleKey(role.key)) {
      throw new BadRequestException("Built-in roles cannot be deleted.");
    }
    if (role._count.staff > 0) {
      throw new BadRequestException(
        `${role._count.staff} staff member(s) still hold this role. Re-role them first.`,
      );
    }

    await this.prisma.staffRole.delete({ where: { id } });
    this.rbac.invalidate();
    await this.audit.record({
      actor: { id: actor.sub, email: actor.email, role: actor.role },
      action: "role.delete",
      entity: "StaffRole",
      entityId: id,
      summary: `Deleted role "${role.name}"`,
      ip,
    });
    return { ok: true };
  }

  // ── Helpers ─────────────────────────────────────────────────────────────────

  /**
   * A 16-character temporary password that satisfies the password policy by
   * construction (upper, lower, digit, symbol) using `randomInt` rather than
   * `Math.random`, since this briefly protects a privileged account.
   */
  private generateTemporaryPassword(): string {
    const pick = (set: string) => set[randomInt(set.length)] as string;
    const chars = [
      pick("ABCDEFGHJKMNPQRSTUVWXYZ"),
      pick("abcdefghijkmnpqrstuvwxyz"),
      pick("23456789"),
      pick(TEMP_SYMBOLS),
      ...Array.from({ length: 12 }, () => pick(TEMP_ALPHABET)),
    ];
    // Fisher-Yates, so the guaranteed classes aren't always in the same slots.
    for (let i = chars.length - 1; i > 0; i--) {
      const j = randomInt(i + 1);
      [chars[i], chars[j]] = [chars[j] as string, chars[i] as string];
    }
    return chars.join("");
  }

  /** Sequential, human-quotable employee id (CB-0001). */
  private async nextEmployeeId(): Promise<string> {
    const count = await this.prisma.staffProfile.count();
    for (let attempt = 0; attempt < 50; attempt++) {
      const candidate = `CB-${String(count + 1 + attempt).padStart(4, "0")}`;
      const taken = await this.prisma.staffProfile.findUnique({
        where: { employeeId: candidate },
        select: { id: true },
      });
      if (!taken) return candidate;
    }
    // Deleted profiles leave gaps that can collide; fall back to random.
    return `CB-${randomBytes(3).toString("hex").toUpperCase()}`;
  }
}
