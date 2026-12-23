import {
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  Injectable,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { ROLES_KEY } from "../common/decorators/roles.decorator";
import { PERMISSIONS_KEY } from "./require-permissions.decorator";
import { RbacService } from "./rbac.service";

/**
 * Enforces `@RequirePermissions(...)` on top of the coarse `RolesGuard`.
 *
 * Runs after JWT authentication, so `req.user` is populated. Routes with no
 * `@RequirePermissions` metadata pass straight through — this guard only ever
 * narrows access, never widens it.
 */
@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly rbac: RbacService,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const required = this.reflector.getAllAndOverride<string[] | undefined>(PERMISSIONS_KEY, [
      ctx.getHandler(),
      ctx.getClass(),
    ]);
    if (!required || required.length === 0) return true;

    const req = ctx.switchToHttp().getRequest();
    const user = req.user as { sub: string; role: string } | undefined;
    if (!user) throw new ForbiddenException("Authentication required");

    // Routes shared with sellers (`@Roles("admin", "seller")` — creating a
    // product, the AI copy tools) carry staff permissions for the admin side.
    // Staff permissions are meaningless for a seller: they have no profile, so
    // a plain check would refuse every seller and break the seller portal.
    // When the route explicitly admits the caller's own non-admin role,
    // RolesGuard has already made the decision and this guard steps aside.
    const allowedRoles = this.reflector.getAllAndOverride<string[] | undefined>(ROLES_KEY, [
      ctx.getHandler(),
      ctx.getClass(),
    ]);
    if (user.role !== "admin" && allowedRoles?.includes(user.role)) return true;

    const access = await this.rbac.accessFor(user.sub);

    if (access.suspended) {
      throw new ForbiddenException("This staff account is suspended.");
    }
    // A provisioned account is inert until its temporary password is rotated.
    // Blocking here rather than at login lets the holder reach the
    // change-password route (which carries no permission requirement) while
    // everything else stays shut.
    if (access.mustChangePassword) {
      throw new ForbiddenException("Set a new password before using the control plane.");
    }

    if (await this.rbac.can(user, required)) return true;

    // Name the missing permission: a staff member who hits a wall should be
    // able to tell their admin exactly what to grant.
    const missing = required.filter((k) => !access.permissions.has(k));
    throw new ForbiddenException(
      `Missing permission${missing.length > 1 ? "s" : ""}: ${missing.join(", ")}`,
    );
  }
}
