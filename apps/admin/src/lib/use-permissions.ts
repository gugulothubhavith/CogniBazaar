import { api } from "@/lib/api";
import type { MyPermissions } from "@/lib/types";
import { useQuery } from "@tanstack/react-query";

/**
 * What the signed-in operator may do.
 *
 * Hiding a nav entry is a courtesy so staff aren't shown doors they cannot
 * open — it is **not** the access control. Every one of these permissions is
 * enforced server-side by `PermissionsGuard`, so a hand-typed URL gets a 403
 * regardless of what this returns.
 */
export function usePermissions() {
  const { data, isLoading } = useQuery({
    queryKey: ["my-permissions"],
    queryFn: api.myPermissions,
    // Permissions change rarely; refetching on every window focus would put a
    // request behind every alt-tab for no benefit.
    staleTime: 60_000,
    retry: false,
  });

  const held = new Set(data?.permissions ?? []);

  // A legacy admin (no staff profile) predates RBAC and keeps full access;
  // while loading, assume unrestricted so the nav doesn't visibly collapse and
  // then re-expand on every page load.
  const unrestricted = isLoading || data?.unrestricted !== false;

  return {
    isLoading,
    me: data as MyPermissions | undefined,
    unrestricted,
    can: (permission?: string) => {
      if (!permission) return true;
      if (unrestricted) return true;
      return held.has(permission);
    },
  };
}
