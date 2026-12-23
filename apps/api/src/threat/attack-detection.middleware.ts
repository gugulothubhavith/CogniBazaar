import { Injectable, type NestMiddleware } from "@nestjs/common";
import type { NextFunction, Request, Response } from "express";
import { DefenseService } from "./defense.service";
import { scanPayload } from "./signatures";
import { ThreatService } from "./threat.service";

// Edge detection middleware. Runs on every request and FAILS OPEN — if anything
// inside throws, we call next() and let the request through. The site must never
// go down because detection errored. Only the single offending IP/request is
// ever stopped; the marketplace stays up for everyone else.

const DDOS_THRESHOLD = 240; // requests / 10s window per IP

@Injectable()
export class AttackDetectionMiddleware implements NestMiddleware {
  constructor(
    private readonly defense: DefenseService,
    private readonly threat: ThreatService,
  ) {}

  use(req: Request, res: Response, next: NextFunction): void {
    try {
      const fwd = req.headers["x-forwarded-for"];
      const ip =
        (typeof fwd === "string" ? fwd.split(",")[0]?.trim() : undefined) || req.socket?.remoteAddress || "unknown";

      // 1) Already-blocked IPs are refused — and ONLY them.
      if (this.defense.isBlocked(ip)) {
        res.status(403).json({
          statusCode: 403,
          message: "Request blocked by CogniBazaar threat defense",
          code: "IP_BLOCKED",
        });
        return; // do not call next()
      }

      const path = req.path;
      const userAgent = typeof req.headers["user-agent"] === "string" ? req.headers["user-agent"] : undefined;

      // 2) DDoS heuristic — record & flag, but don't block this request (the
      // resulting auto-block takes effect on the NEXT request from this IP).
      const rate = this.defense.recordHit(ip);
      if (rate > DDOS_THRESHOLD) {
        void this.threat.ingest({ kind: "ddos", ip, path, userAgent, detail: { rate } });
        next();
        return;
      }

      // 3) Bot heuristic — missing UA on an api request. Record only.
      const method = (req.method || "GET").toUpperCase();
      if (!userAgent && (method === "GET" || method === "POST") && path.includes("/api")) {
        void this.threat.ingest({ kind: "bot", ip, path, suggestedLevel: 2, detail: { reason: "missing user-agent" } });
      }

      // 4) Signature scan of query + body. A hit rejects THIS request only.
      const hit = scanPayload({ query: req.query as unknown, body: req.body as unknown });
      if (hit) {
        void this.threat.ingest({
          kind: hit.kind, // already "sqli" | "xss" | "path_traversal"
          ip,
          path,
          userAgent,
          detail: { field: hit.field, pattern: hit.pattern },
        });
        res.status(400).json({
          statusCode: 400,
          message: "Request rejected by threat defense",
          code: "MALICIOUS_PAYLOAD",
        });
        return; // do not call next()
      }

      next();
    } catch {
      // FAIL OPEN — never take the site down because detection errored.
      next();
    }
  }
}
