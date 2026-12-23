import { ApiProperty, ApiPropertyOptional, PartialType } from "@nestjs/swagger";
import {
  IsBoolean,
  IsDateString,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Min,
} from "class-validator";

export const DISCOUNT_SCOPES = [
  "global",
  "category",
  "product",
  "seller",
  "brand",
  "time_based",
  "dynamic",
  "ai",
  "clearance",
  "demand",
] as const;

export const DISCOUNT_TYPES = ["percent", "fixed"] as const;

export class CreateDiscountDto {
  @ApiProperty() @IsString() name: string;
  @ApiPropertyOptional({ enum: DISCOUNT_SCOPES })
  @IsOptional()
  @IsIn(DISCOUNT_SCOPES as unknown as string[])
  scope?: string;
  @ApiPropertyOptional({ enum: DISCOUNT_TYPES })
  @IsOptional()
  @IsIn(DISCOUNT_TYPES as unknown as string[])
  type?: string;
  @ApiPropertyOptional() @IsOptional() @IsNumber() @Min(0) value?: number;
  @ApiPropertyOptional({ description: "category slug / brand / sellerId / productId, per scope" })
  @IsOptional()
  @IsString()
  target?: string;
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(0) minQty?: number;
  @ApiPropertyOptional() @IsOptional() @IsNumber() @Min(0) maxDiscount?: number;
  @ApiPropertyOptional() @IsOptional() @IsInt() priority?: number;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() stackable?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() aiOptimized?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() active?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsDateString() startsAt?: string;
  @ApiPropertyOptional() @IsOptional() @IsDateString() endsAt?: string;
}

export class UpdateDiscountDto extends PartialType(CreateDiscountDto) {}
