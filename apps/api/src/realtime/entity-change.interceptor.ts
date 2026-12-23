import {
  type CallHandler,
  type ExecutionContext,
  Injectable,
  type NestInterceptor,
} from "@nestjs/common";
import { ENTITY_CHANGED_EVENT, actionFromMethod, resourceFromPath } from "./entity-events";
import type { Request } from "express";
import type { Observable } from "rxjs";
import { tap } from "rxjs/operators";
import { RealtimeGateway } from "./realtime.gateway";

/**
 * Announces every successful mutation so open admin sessions can refresh.
 *
 * Before this, the API broadcast six events in total and none of them covered
 * ads, products, complaints, staff or settings — so the admin only ever showed
 * what was true when the page loaded, and an operator had to press reload to see
 * their own change land, let alone anyone else's.
 *
 * Deliberately an interceptor rather than a call in each service. There are
 * dozens of mutating endpoints across twenty-odd modules; adding a line to each
 * means the next module to be written silently misses it, which is precisely the
 * failure being fixed. One cross-cutting hook cannot be forgotten.
 *
 * The payload carries no record data — only the resource token, the action and a
 * timestamp — and goes to the admin room alone. An event saying "something in
 * `complaints` changed" is enough to invalidate a cache, and it cannot leak a
 * customer's message to anyone.
 */
@Injectable()
export class EntityChangeInterceptor implements NestInterceptor {
  constructor(private readonly realtime: RealtimeGateway) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    // Only HTTP. A websocket or scheduled context has no request to inspect, and
    // calling switchToHttp() on one throws.
    if (context.getType() !== "http") return next.handle();

    const request = context.switchToHttp().getRequest<Request>();
    const action = actionFromMethod(request.method);
    if (!action) return next.handle();

    // `originalUrl` rather than `path`: Nest's global "api" prefix is part of the
    // former, and the resource mapping is written against the full route.
    const resource = resourceFromPath(request.originalUrl ?? request.url ?? "");
    if (!resource) return next.handle();

    return next.handle().pipe(
      // `tap` on the success channel only. A rejected or failed request must not
      // announce a change that never happened — an admin refreshing on a 403
      // would see the same stale data and trust it more.
      tap(() => {
        this.realtime.toAdmins(ENTITY_CHANGED_EVENT, {
          resource,
          action,
          at: new Date().toISOString(),
        });
      }),
    );
  }
}
