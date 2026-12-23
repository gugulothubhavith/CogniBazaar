import { ApiProperty, ApiPropertyOptional, PartialType } from "@nestjs/swagger";
import {
  IsBoolean,
  IsDateString,
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  Min,
} from "class-validator";

export const SALE_KINDS = [
  "big_billion",
  "festival",
  "diwali",
  "summer",
  "winter",
  "new_user",
  "clearance",
  "brand",
  "category",
  "lightning",
] as const;

export const SALE_STATUSES = ["draft", "scheduled", "active", "paused", "ended"] as const;

export class CreateSaleDto {
  @ApiProperty() @IsString() name: string;
  // omit to auto-generate from name
  @ApiPropertyOptional() @IsOptional() @IsString() slug?: string;
  @ApiPropertyOptional({ enum: SALE_KINDS })
  @IsOptional()
  @IsIn(SALE_KINDS as unknown as string[])
  kind?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() logo?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() banner?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() theme?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() description?: string;
  @ApiPropertyOptional() @IsOptional() @IsNumber() @Min(0) discountPct?: number;
  @ApiPropertyOptional({ description: "CSV category slugs" }) @IsOptional() @IsString() categories?: string;
  @ApiPropertyOptional({ description: "CSV product ids" }) @IsOptional() @IsString() productIds?: string;
  @ApiPropertyOptional({ description: "CSV seller ids" }) @IsOptional() @IsString() sellerIds?: string;
  @ApiPropertyOptional({ description: "CSV regions" }) @IsOptional() @IsString() regions?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() landingHeadline?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() landingSub?: string;
  @ApiPropertyOptional({ enum: SALE_STATUSES })
  @IsOptional()
  @IsIn(SALE_STATUSES as unknown as string[])
  status?: string;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() active?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsDateString() startsAt?: string;
  @ApiPropertyOptional() @IsOptional() @IsDateString() endsAt?: string;
}

export class UpdateSaleDto extends PartialType(CreateSaleDto) {}

export class SaleStatusDto {
  @ApiProperty({ enum: SALE_STATUSES })
  @IsIn(SALE_STATUSES as unknown as string[])
  status: string;
}
