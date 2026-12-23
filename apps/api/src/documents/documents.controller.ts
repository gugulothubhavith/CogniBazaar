import { Body, Controller, Get, Param, Post, Query, Req, Res, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import type { Response } from "express";
import { Roles } from "../common/decorators/roles.decorator";
import { JwtAuthGuard } from "../common/guards/jwt-auth.guard";
import { RolesGuard } from "../common/guards/roles.guard";
import { DocType } from "./company";
import { DocumentsService } from "./documents.service";
import { DocumentQueryDto, IssueDocumentDto } from "./dto";
import { PermissionsGuard } from "../rbac/permissions.guard";
import { RequirePermissions } from "../rbac/require-permissions.decorator";

@ApiTags("documents")
@Controller("documents")
export class DocumentsController {
  constructor(private readonly documents: DocumentsService) {}

  // ── Admin: list ──
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles("admin")
  @RequirePermissions("orders:read")
  @Get()
  list(@Query() q: DocumentQueryDto) {
    return this.documents.list({ type: q.type, take: q.take });
  }

  // ── Admin: issue a single document ──
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles("admin")
  @RequirePermissions("orders:write")
  @Post("issue")
  issue(@Body() body: IssueDocumentDto) {
    return this.documents.issue(body.type as DocType, {
      orderId: body.orderId,
      shipmentId: body.shipmentId,
      extra: body.extra,
    });
  }

  // ── Admin: generate the standard doc set for an order ──
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles("admin")
  @RequirePermissions("orders:write")
  @Post("order/:orderId/generate")
  generate(@Param("orderId") orderId: string) {
    return this.documents.generateForOrder(orderId);
  }

  // ── Authenticated: my documents (My Orders) ──
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @Get("mine")
  mine(@Req() req: { user: { sub: string; role: string } }) {
    return this.documents.listForUser(req.user.sub);
  }

  // ── Authenticated: stream the PDF inline ──
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @Get(":id/pdf")
  async pdf(
    @Param("id") id: string,
    @Req() req: { user: { sub: string; role: string } },
    @Res() res: Response,
  ): Promise<void> {
    const { buffer, filename } = await this.documents.renderPdf(id, req.user);
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `inline; filename="${filename}"`);
    res.end(buffer);
  }
}
