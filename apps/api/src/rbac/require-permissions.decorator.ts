import { SetMetadata } from "@nestjs/common";

export const PERMISSIONS_KEY = "required_permissions";

/**
 * Restrict a route to staff holding *all* of the listed permissions.
 *
 * Sits alongside `@Roles("admin")` rather than replacing it: `@Roles` answers
 * "is this an internal user at all", this answers "may this particular internal
 * user do this particular thing".
 *
 *   @Roles("admin")
 *   @RequirePermissions("payouts:write")
 *   releasePayout() {}
 */
export const RequirePermissions = (...permissions: string[]) =>
  SetMetadata(PERMISSIONS_KEY, permissions);
