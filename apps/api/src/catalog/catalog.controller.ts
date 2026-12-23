import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import type { Request } from "express";
import { type AuthUser, CurrentUser } from "../common/decorators/current-user.decorator";
import { Roles } from "../common/decorators/roles.decorator";
import { JwtAuthGuard } from "../common/guards/jwt-auth.guard";
import { RolesGuard } from "../common/guards/roles.guard";
import { CatalogService, type ProductQuery } from "./catalog.service";
import {
  CreateCategoryDto,
  CreateProductDto,
  CreateReviewDto,
  FlagReviewDto,
  UpdateCategoryDto,
  UpdateProductDto,
} from "./dto";
import { PermissionsGuard } from "../rbac/permissions.guard";
import { RequirePermissions } from "../rbac/require-permissions.decorator";

@ApiTags("catalog")
@Controller("catalog")
export class CatalogController {
  constructor(private readonly catalog: CatalogService) {}

  // ── Public reads ──
  @Get("categories")
  categories() {
    return this.catalog.categories();
  }

  @Get("sellers")
  sellers() {
    return this.catalog.sellers();
  }

  // Real storefront counts for the home page — keeps marketing numbers honest.
  @Get("stats")
  stats() {
    return this.catalog.stats();
  }

  @Get("products")
  products(@Query() query: ProductQuery) {
    return this.catalog.products(query);
  }

  // Public search autocomplete for the storefront search box.
  @Get("search/suggest")
  suggest(@Query("q") q = "") {
    return this.catalog.suggest(q);
  }

  @Get("products/:idOrSlug")
  product(@Param("idOrSlug") idOrSlug: string) {
    return this.catalog.product(idOrSlug);
  }

  @Get("products/:id/price-history")
  priceHistory(@Param("id") id: string) {
    return this.catalog.priceHistory(id);
  }

  // ── Product writes (admin or owning seller) ──
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles("admin", "seller")
  @Post("products")
  @RequirePermissions("products:write")
  createProduct(@Body() dto: CreateProductDto, @CurrentUser() user: AuthUser, @Req() req: Request) {
    return this.catalog.createProduct(dto, user, req.ip);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles("admin", "seller")
  @Patch("products/:id")
  @RequirePermissions("products:write")
  updateProduct(
    @Param("id") id: string,
    @Body() dto: UpdateProductDto,
    @CurrentUser() user: AuthUser,
    @Req() req: Request,
  ) {
    return this.catalog.updateProduct(id, dto, user, req.ip);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles("admin", "seller")
  @Delete("products/:id")
  @RequirePermissions("products:delete")
  deleteProduct(@Param("id") id: string, @CurrentUser() user: AuthUser, @Req() req: Request) {
    return this.catalog.deleteProduct(id, user, req.ip);
  }

  // ── Reviews (any authenticated user) ──
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @Get("reviews/mine")
  myReviews(@CurrentUser("sub") userId: string) {
    return this.catalog.myReviews(userId);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @Post("products/:id/reviews")
  createReview(
    @Param("id") id: string,
    @Body() dto: CreateReviewDto,
    @CurrentUser("sub") userId: string,
  ) {
    return this.catalog.createReview(id, userId, dto);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @Post("reviews/:id/flag")
  flagReview(@Param("id") id: string, @Body() dto: FlagReviewDto) {
    return this.catalog.flagReview(id, dto.reason);
  }

  // ── Categories (admin only) ──
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles("admin")
  @RequirePermissions("products:write")
  @Post("categories")
  createCategory(
    @Body() dto: CreateCategoryDto,
    @CurrentUser() user: AuthUser,
    @Req() req: Request,
  ) {
    return this.catalog.createCategory(dto, user, req.ip);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles("admin")
  @RequirePermissions("products:write")
  @Patch("categories/:slug")
  updateCategory(
    @Param("slug") slug: string,
    @Body() dto: UpdateCategoryDto,
    @CurrentUser() user: AuthUser,
    @Req() req: Request,
  ) {
    return this.catalog.updateCategory(slug, dto, user, req.ip);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles("admin")
  @RequirePermissions("products:write")
  @Delete("categories/:slug")
  deleteCategory(@Param("slug") slug: string, @CurrentUser() user: AuthUser, @Req() req: Request) {
    return this.catalog.deleteCategory(slug, user, req.ip);
  }

  // ── Embedding reindex (admin) ──
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles("admin")
  @RequirePermissions("products:write")
  @Post("reindex")
  reindex(@CurrentUser() user: AuthUser, @Req() req: Request) {
    return this.catalog.reindexEmbeddings(user, req.ip);
  }
}
