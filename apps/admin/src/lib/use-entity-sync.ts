import { ENTITY_CHANGED_EVENT, type EntityChange } from "@cognibazaar/ui";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { type Socket, io } from "socket.io-client";
import { SOCKET_URL } from "./api-base";
import { getToken } from "./api";

/**
 * Keeps the control plane's caches in step with the server.
 *
 * The admin used to show whatever was true when the page loaded. Its only socket
 * subscription fed the SOC panels and never touched React Query, `staleTime` was
 * 30s with `refetchOnWindowFocus` off, and each page invalidated only the queries
 * it had mutated itself. So a change made in another tab, by another
 * administrator, or by a customer placing an order, appeared only after a manual
 * reload — and even an operator's own edit could look like it had not saved.
 *
 * The API now broadcasts `entity:changed` after every successful mutation
 * (`EntityChangeInterceptor`), carrying just a resource token. This maps that
 * token onto the matching query keys and invalidates them.
 */

/**
 * Extra cache keys to refresh for a given resource.
 *
 * Some screens aggregate: the dashboard and executive overview summarise orders
 * and complaints, and analytics counts products. Invalidating only the obvious
 * key would leave those tiles stale, which reads as the same bug in a different
 * place.
 */
const FANOUT: Readonly<Record<string, readonly string[]>> = {
  "admin-orders": ["exec-overview", "exec-revenue", "exec-activity", "analytics-overview"],
  complaints: ["complaint-stats", "exec-activity", "complaint-thread"],
  // Returns fan out to orders: approving one changes what the order queue and
  // the executive tiles should show.
  returns: ["admin-orders", "exec-activity"],
  products: ["all-products", "analytics-overview"],
  categories: ["products", "all-products"],
  ads: ["cms"],
  banners: ["cms"],
  company: ["public-settings"],
  staff: ["rbac-roles", "rbac-permissions", "my-permissions"],
  "bug-reports": ["bug-report-stats", "exec-activity"],
};

export function useEntitySync(): void {
  const queryClient = useQueryClient();

  useEffect(() => {
    const token = getToken();
    // No token means no admin room, so the server would never send anything.
    if (!token) return;

    const socket: Socket = io(SOCKET_URL, {
      auth: { token },
      transports: ["websocket", "polling"],
      reconnectionDelay: 2000,
    });

    socket.on(ENTITY_CHANGED_EVENT, (change: EntityChange) => {
      if (!change?.resource) return;
      const keys = [change.resource, ...(FANOUT[change.resource] ?? [])];
      for (const key of keys) {
        // Prefix match, so ["ads", placement] and ["ads"] are both refreshed —
        // an exact-key invalidation would miss every parameterised query.
        queryClient.invalidateQueries({ queryKey: [key] });
      }
    });

    // A reconnect means the socket was away and may have missed events. Refresh
    // everything rather than trusting caches of unknown age.
    socket.on("reconnect", () => queryClient.invalidateQueries());

    return () => {
      socket.off();
      socket.disconnect();
    };
  }, [queryClient]);
}
