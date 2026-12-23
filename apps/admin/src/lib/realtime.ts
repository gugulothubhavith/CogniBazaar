import { useEffect, useRef, useState } from "react";
import { type Socket, io } from "socket.io-client";
import { getToken } from "./api";
import type { SocTick } from "./types";

// One definition of the websocket origin, shared with useEntitySync — see the
// note in api-base.ts about why this cannot be derived from BASE.
import { SOCKET_URL } from "./api-base";

export type ThreatPing = {
  kind: string;
  level: number;
  ip?: string;
  action: string;
  at: string;
};

export type SocStream = {
  connected: boolean;
  /** Latest full AIOPS snapshot (agents + system), pushed every ~15s. */
  tick: SocTick | null;
  /** Rolling feed of recent threat detections (newest first, capped). */
  threats: ThreatPing[];
  /** Incremental count of incident broadcasts since mount. */
  incidents: number;
};

/**
 * Subscribe to the live Security Operations feed broadcast by the API's
 * RealtimeGateway: `soc:tick` (agent health + system metrics), `soc:threat`
 * (attack detections) and `soc:incident` (correlated incidents).
 */
export function useSocStream(): SocStream {
  const [connected, setConnected] = useState(false);
  const [tick, setTick] = useState<SocTick | null>(null);
  const [threats, setThreats] = useState<ThreatPing[]>([]);
  const [incidents, setIncidents] = useState(0);
  const socketRef = useRef<Socket | null>(null);

  useEffect(() => {
    // Authenticate the socket so the API can place this admin in the admin-only
    // SOC room; an unauthenticated socket is rejected by the gateway.
    const socket = io(SOCKET_URL, {
      auth: { token: getToken() ?? "" },
      transports: ["websocket", "polling"],
      reconnectionDelay: 2000,
    });
    socketRef.current = socket;

    socket.on("connect", () => setConnected(true));
    socket.on("disconnect", () => setConnected(false));
    socket.on("soc:tick", (payload: SocTick) => setTick(payload));
    socket.on("soc:threat", (payload: ThreatPing) =>
      setThreats((prev) => [payload, ...prev].slice(0, 50)),
    );
    socket.on("soc:incident", () => setIncidents((n) => n + 1));

    return () => {
      socket.off();
      socket.disconnect();
      socketRef.current = null;
    };
  }, []);

  return { connected, tick, threats, incidents };
}
