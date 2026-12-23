import {
  type CanActivate,
  type ExecutionContext,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { JwtService } from "@nestjs/jwt";
import { CacheService } from "../../cache/cache.service";
import { PrismaService } from "../../prisma/prisma.service";

/** Cache key for the authorization facts we re-read per request. */
export const authzKey = (userId: string) => `authz:user:${userId}`;

/**
 * How long a user's status/role may be stale.
 *
 * The signature check alone is not enough: a JWT keeps asserting whatever was
 * true when it was minted, so a suspended account or a demoted admin kept full
 * access for the remaining lifetime of the access token (15 minutes) — exactly
 * the window that matters when an admin is shutting down active abuse.
 *
 * Re-reading the user on every request would put a database round-trip in front
 * of the entire API, so the two fields that gate access are cached briefly.
 * Suspension additionally deletes the key (see AuthService.setUserStatus), so
 * the normal case is immediate and this TTL only bounds the paths that change
 * a user some other way.
 */
const AUTHZ_TTL_SECONDS = 30;

type AuthzFacts = { status: string; role: string } | null;

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    private readonly prisma: PrismaService,
    private readonly cache: CacheService,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const req = ctx.switchToHttp().getRequest();
    const auth: string | undefined = req.headers?.authorization;
    if (!auth?.startsWith("Bearer ")) {
      throw new UnauthorizedException("Missing bearer token");
    }
    let payload: { sub: string; role: string; email?: string };
    try {
      payload = await this.jwt.verifyAsync(auth.slice(7), {
        secret: this.config.get<string>("JWT_ACCESS_SECRET"),
      });
    } catch {
      throw new UnauthorizedException("Invalid or expired token");
    }

    const facts = await this.cache.wrap<AuthzFacts>(
      authzKey(payload.sub),
      AUTHZ_TTL_SECONDS,
      async () =>
        await this.prisma.user.findUnique({
          where: { id: payload.sub },
          select: { status: true, role: true },
        }),
    );

    // Deleted account, or one suspended since the token was issued.
    if (!facts) throw new UnauthorizedException("Invalid or expired token");
    if (facts.status === "suspended") throw new UnauthorizedException("Account suspended");

    // Role comes from the database, not the token claim, so a demotion takes
    // effect without waiting for the old token to expire.
    req.user = { sub: payload.sub, role: facts.role, email: payload.email };
    return true;
  }
}
