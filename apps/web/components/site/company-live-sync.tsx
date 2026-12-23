"use client";

import { API } from "@/lib/api-base";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { type Socket, io } from "socket.io-client";

/**
 * Keeps company details live across open storefront tabs.
 *
 * When an administrator saves under Company & Legal Identity, the API purges
 * this app's data cache (POST /api/revalidate) and broadcasts `company:updated`
 * on the public Socket.IO room. This component listens for that event and calls
 * `router.refresh()`, which re-runs the Server Components — footer, legal pages,
 * help centre — against the now-purged cache, so the new details appear without
 * anyone pressing reload.
 *
 * Deliberately unauthenticated: company details render for logged-out visitors
 * too, so this cannot depend on a session the way `useRealtime` does. The public
 * room only ever carries non-personal marketplace events.
 *
 * Renders nothing, and never throws — realtime is an enhancement. If the socket
 * cannot connect, the 60s revalidate in `getCompany()` still applies the change.
 */
export function CompanyLiveSync() {
  const router = useRouter();
  const queryClient = useQueryClient();

  useEffect(() => {
    let socket: Socket | null = null;
    try {
      socket = io(API, {
        transports: ["websocket", "polling"],
        reconnection: true,
        // No `auth` payload: this is the anonymous public listener.
      });
      socket.on("company:updated", () => {
        // Server Components (footer, legal pages) re-render from the purged cache…
        router.refresh();
        // …and any Client Component reading the profile through react-query
        // (the contact page) drops its cached copy.
        queryClient.invalidateQueries({ queryKey: ["company-profile"] });
      });
    } catch {
      // Never break the page because realtime is unavailable.
    }
    return () => {
      socket?.disconnect();
    };
  }, [router, queryClient]);

  return null;
}
