import { type CanActivate, type ExecutionContext, Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { JwtService } from "@nestjs/jwt";

/**
 * Non-blocking auth: if a valid bearer token is present it populates `req.user`
 * (so downstream guards like UserThrottlerGuard can key by account); if the
 * token is missing or invalid it simply leaves the request anonymous and
 * allows it through. Never throws. Place it BEFORE UserThrottlerGuard in
 * `@UseGuards(...)` so the per-user tracker sees `req.user.sub`.
 */
@Injectable()
export class OptionalJwtAuthGuard implements CanActivate {
  constructor(
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const req = ctx.switchToHttp().getRequest();
    const auth: string | undefined = req.headers?.authorization;
    if (auth?.startsWith("Bearer ")) {
      try {
        const payload = await this.jwt.verifyAsync(auth.slice(7), {
          secret: this.config.get<string>("JWT_ACCESS_SECRET"),
        });
        req.user = { sub: payload.sub, role: payload.role, email: payload.email };
      } catch {
        // invalid/expired token → stay anonymous, don't block public AI access
      }
    }
    return true;
  }
}
