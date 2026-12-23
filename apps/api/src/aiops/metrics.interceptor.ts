import { type CallHandler, type ExecutionContext, Injectable, type NestInterceptor } from "@nestjs/common";
import type { Request, Response } from "express";
import type { Observable } from "rxjs";
import { tap } from "rxjs/operators";
import { MetricsService } from "./metrics.service";

// Records every HTTP request into the Prometheus registry after it resolves.
// Provided + exported by the module; register globally from main.ts if desired.
@Injectable()
export class MetricsInterceptor implements NestInterceptor {
  constructor(private readonly metrics: MetricsService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const http = context.switchToHttp();
    const req = http.getRequest<Request>();
    const res = http.getResponse<Response>();
    return next.handle().pipe(
      tap({
        next: () => this.metrics.incRequest(req.method, res.statusCode),
        error: () => this.metrics.incRequest(req.method, res.statusCode || 500),
      }),
    );
  }
}
