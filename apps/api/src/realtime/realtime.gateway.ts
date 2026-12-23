import { Logger } from "@nestjs/common";
// Value imports, not `import type` — see the note in settings.service.ts:
// constructor-injected classes must survive compilation for Nest to resolve them.
import { ConfigService } from "@nestjs/config";
import { JwtService } from "@nestjs/jwt";
import {
  type OnGatewayConnection,
  type OnGatewayDisconnect,
  WebSocketGateway,
  WebSocketServer,
} from "@nestjs/websockets";
import type { Server, Socket } from "socket.io";

// CORS allow-list mirrors the HTTP API (no `origin: true` reflect-any).
const WS_ORIGINS = (process.env.CORS_ORIGIN ?? "http://localhost:3000")
  .split(",")
  .map((o) => o.trim());

/**
 * Room every socket joins, authenticated or not. Only ever carries data that is
 * already public on the storefront — never anything user-scoped.
 */
const PUBLIC_ROOM = "room:public";

/**
 * Socket.IO gateway for real-time marketplace events — order status updates,
 * notifications, and live insights.
 *
 * The connection is AUTHENTICATED: clients pass their access token in the
 * Socket.IO handshake (`auth: { token }`), and the per-user room is derived from
 * the verified JWT — never from a client-supplied query param. Admins also join a
 * dedicated `room:admin` for SOC/security events.
 */
@WebSocketGateway({ cors: { origin: WS_ORIGINS, credentials: true } })
export class RealtimeGateway implements OnGatewayConnection, OnGatewayDisconnect {
  private readonly logger = new Logger("RealtimeGateway");

  constructor(
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
  ) {}

  @WebSocketServer()
  server!: Server;

  async handleConnection(client: Socket) {
    // Every socket — signed in or not — joins the public room. It carries only
    // marketplace-wide, non-personal events (anonymised order ticker, company
    // detail changes), which anonymous visitors need: the storefront footer and
    // legal pages render company details for logged-out users too.
    client.join(PUBLIC_ROOM);

    const token = this.extractToken(client);
    if (!token) {
      // Anonymous listener. No user room, no admin room, no client.data identity
      // — it can only ever receive what is broadcast to the public room.
      this.logger.log(`socket connected ${client.id} (anonymous, public only)`);
      return;
    }
    try {
      const payload = await this.jwt.verifyAsync(token, {
        secret: this.config.get<string>("JWT_ACCESS_SECRET"),
      });
      const userId = String(payload.sub);
      const role = String(payload.role ?? "");
      (client.data as { userId?: string; role?: string }).userId = userId;
      (client.data as { userId?: string; role?: string }).role = role;
      client.join(`user:${userId}`);
      if (role === "admin") client.join("room:admin");
      this.logger.log(`socket connected ${client.id} (user ${userId}${role ? `, ${role}` : ""})`);
    } catch {
      // A malformed or expired token must not silently upgrade to a session;
      // drop the identity and keep the socket as an anonymous public listener.
      this.logger.warn(`socket ${client.id} presented an invalid token — public only`);
    }
  }

  handleDisconnect(client: Socket) {
    this.logger.log(`socket disconnected ${client.id}`);
  }

  /** Read the bearer token from the Socket.IO handshake (auth payload or header). */
  private extractToken(client: Socket): string {
    const auth = client.handshake.auth as { token?: string } | undefined;
    if (typeof auth?.token === "string" && auth.token) return auth.token.replace(/^Bearer\s+/i, "");
    const header = client.handshake.headers?.authorization;
    if (typeof header === "string" && header.startsWith("Bearer ")) return header.slice(7);
    return "";
  }

  /**
   * Marketplace-wide event to every connected client, including anonymous
   * visitors. Payloads MUST be non-personal — this reaches logged-out browsers.
   */
  broadcast(event: string, payload: unknown) {
    this.server?.to(PUBLIC_ROOM).emit(event, payload);
  }

  /** Targeted event to one user's room (order status, alerts). */
  toUser(userId: string, event: string, payload: unknown) {
    this.server?.to(`user:${userId}`).emit(event, payload);
  }

  /** Admin-only event (SOC threat feed, security incidents) — never broadcast publicly. */
  toAdmins(event: string, payload: unknown) {
    this.server?.to("room:admin").emit(event, payload);
  }
}
