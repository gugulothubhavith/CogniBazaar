import { ApiProperty, ApiPropertyOptional, PartialType } from "@nestjs/swagger";
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUrl,
  Max,
  Min,
  MinLength,
} from "class-validator";

export class CreateProductDto {
  @ApiProperty() @IsString() @MinLength(2) title: string;
  @ApiProperty() @IsString() brand: string;
  @ApiProperty() @IsString() categorySlug: string;
  @ApiProperty() @IsString() subcategory: string;
  @ApiPropertyOptional() @IsOptional() @IsString() emoji?: string;
  @ApiProperty({ description: "Selling price (whole units, e.g. paise/cents)" })
  @IsInt()
  @Min(0)
  price: number;
  @ApiProperty({ description: "MRP / list price" }) @IsInt() @Min(0) mrp: number;
  @ApiPropertyOptional() @IsOptional() @IsString() description?: string;
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(0) stock?: number;
  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  highlights?: string[];
  @ApiPropertyOptional({ type: [Object] }) @IsOptional() @IsArray() variants?: unknown[];
  @ApiPropertyOptional({
    type: [String],
    description: "Gallery URLs. First is the thumbnail used in carts, orders and admin tables.",
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(12)
  // Restricted to http(s): these land in `src` attributes across three
  // frontends, and an unvalidated string would let a seller store a
  // `javascript:` or `data:` URL for someone else's browser to run.
  @IsUrl({ protocols: ["http", "https"], require_protocol: true }, { each: true })
  images?: string[];
  @ApiPropertyOptional() @IsOptional() @IsString() slug?: string;
  @ApiPropertyOptional({ description: "Admin only; sellers always create under their own account." })
  @IsOptional()
  @IsString()
  sellerId?: string;
}

export class UpdateProductDto extends PartialType(CreateProductDto) {}

export class CreateCategoryDto {
  @ApiProperty() @IsString() slug: string;
  @ApiProperty() @IsString() name: string;
  @ApiPropertyOptional() @IsOptional() @IsString() emoji?: string;
  @ApiPropertyOptional({ description: "Real category image URL (replaces emoji on the storefront)" })
  @IsOptional()
  @IsString()
  imageUrl?: string;
  @ApiPropertyOptional({ description: "Per-category sale commission %" })
  @IsOptional()
  @IsNumber()
  @Min(0)
  commissionPct?: number;
  @ApiPropertyOptional({ description: "Use this category's commission % on sales" })
  @IsOptional()
  @IsBoolean()
  commissionEnabled?: boolean;
}

export class UpdateCategoryDto extends PartialType(CreateCategoryDto) {}

export class CreateReviewDto {
  @ApiProperty({ minimum: 1, maximum: 5 }) @IsInt() @Min(1) @Max(5) rating: number;
  @ApiProperty() @IsString() @MinLength(2) title: string;
  @ApiProperty() @IsString() @MinLength(2) body: string;
}

export class FlagReviewDto {
  @ApiPropertyOptional() @IsOptional() @IsString() reason?: string;
}
