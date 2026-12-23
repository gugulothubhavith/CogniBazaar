import { type ExecutionContext, createParamDecorator } from "@nestjs/common";

export type AuthUser = { sub: string; role: string; email: string };

export const CurrentUser = createParamDecorator(
  (data: keyof AuthUser | undefined, ctx: ExecutionContext) => {
    const req = ctx.switchToHttp().getRequest();
    const user = req.user as AuthUser | undefined;
    return data ? user?.[data] : user;
  },
);
