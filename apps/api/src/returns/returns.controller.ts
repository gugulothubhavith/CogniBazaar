import { Body, Controller, Get, Param, Post, Query, Req, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import { IsIn, IsOptional, IsString, MaxLength } from "class-validator";
import { Roles } from "../common/decorators/roles.decorator";
import { JwtAuthGuard } from "../common/guards/jwt-auth.guard";
import { RolesGuard } from "../common/guards/roles.guard";
import { PermissionsGuard } from "../rbac/permissions.guard";
import { RequirePermissions } from "../rbac/require-permissions.decorator";
import {
  RETURN_REASONS,
  RETURN_STATUSES,
  RETURN_TYPES,
  type ReturnReason,
  type ReturnStatus,
  type ReturnType,
} from "./returns-policy";
import { ReturnsService } from "./returns.service";

class RequestReturnDto {
  @IsString() orderItemId: string;
  @IsIn(RETURN_TYPES as unknown as string[]) type: ReturnType;
  @IsIn(RETURN_REASONS as unknown as string[]) reason: ReturnReason;
  @IsOptional() @IsString() @MaxLength(2000) note?: string;
}

class TransitionDto {
  @IsIn(RETURN_STATUSES as unknown as string[]) status: ReturnStatus;
  @IsOptional() @IsString() @MaxLength(2000) note?: string;
}

type AuthedRequest = { user: { sub: string; role: string; name?: string; email?: string } };

@ApiTags("returns")
@ApiBearerAuth()
@Controller("returns")
export class ReturnsController {
  constructor(private readonly returns: ReturnsService) {}

  @Get("policy")
  @ApiOperation({ summary: "The active returns policy (windows, exclusions)" })
  policy() {
    return this.returns.policy();
  }

  @UseGuards(JwtAuthGuard)
  @Get("eligibility/:productId")
  @ApiOperation({
    summary: "Whether the caller bought this product, and what they may do with it",
  })
  eligibility(@Req() req: AuthedRequest, @Param("productId") productId: string) {
    return this.returns.eligibilityForProduct(req.user.sub, productId);
  }

  @UseGuards(JwtAuthGuard)
  @Get("mine")
  mine(@Req() req: AuthedRequest) {
    return this.returns.listMine(req.user.sub);
  }

  @UseGuards(JwtAuthGuard)
  @Post()
  @ApiOperation({ summary: "Raise a return or replacement for one order line" })
  request(@Req() req: AuthedRequest, @Body() dto: RequestReturnDto) {
    return this.returns.request(req.user.sub, dto);
  }

  /**
   * One transition endpoint for all three parties.
   *
   * Who may do what is decided in `returns-policy.ts` (`canActorTransition`) and
   * enforced in the service against the caller's real role — not by having three
   * near-identical endpoints whose guards drift apart over time.
   */
  @UseGuards(JwtAuthGuard)
  @Post(":id/status")
  transition(@Req() req: AuthedRequest, @Param("id") id: string, @Body() dto: TransitionDto) {
    const role = req.user.role === "admin" || req.user.role === "seller" ? req.user.role : "customer";
    return this.returns.transition(
      { id: req.user.sub, role, name: req.user.name ?? req.user.email ?? "User" },
      id,
      dto.status,
      dto.note,
    );
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles("seller")
  @Get("seller/mine")
  forSeller(@Req() req: AuthedRequest, @Query("status") status?: string) {
    return this.returns.listForSeller(req.user.sub, status);
  }

  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles("admin")
  @RequirePermissions("support:read")
  @Get()
  all(@Query("status") status?: string, @Query("sellerId") sellerId?: string) {
    return this.returns.listAll(status, sellerId);
  }
}
