"use client";

import { useEffect, useRef } from "react";
import { io, type Socket } from "socket.io-client";
import { API, getToken } from "@/lib/api";
import { useAuth } from "@/lib/auth";

/**
 * Subscribe to realtime events for the signed-in user over Socket.IO. The API's
 * RealtimeGateway joins each socket to a `user:<id>` room and emits targeted
 * events (e.g. `payment:success`, `order:created`). This hook keeps one shared
 * connection per mount and invokes `onEvent(event, payload)` for each message.
 *
 * Used to flip the UI to "Paid / Active" the instant a payment lands — no polling,
 * no refresh — complementing the synchronous verify call on the same action.
 */
export function useRealtime(
  onEvent: (event: string, payload: unknown) => void,
  events: string[] = ["payment:success", "order:created", "order:incoming"],
) {
  const { user, isAuthed } = useAuth();
  const cb = useRef(onEvent);
  cb.current = onEvent;

  useEffect(() => {
    if (!isAuthed || !user?.id) return;
    let socket: Socket | null = null;
    try {
      // Authenticate the socket with the access token; the API derives the
      // user room from the verified JWT (never a client-supplied userId).
      socket = io(API, {
        auth: { token: getToken() ?? "" },
        transports: ["websocket", "polling"],
        reconnection: true,
      });
      for (const ev of events) {
        socket.on(ev, (payload: unknown) => cb.current(ev, payload));
      }
    } catch {
      // Realtime is an enhancement; never break the page if it can't connect.
    }
    return () => {
      socket?.disconnect();
    };
    // events array is static per call site; user id drives reconnect.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthed, user?.id]);
}
