import { ApiProperty, ApiPropertyOptional, PartialType } from "@nestjs/swagger";
import {
  IsBoolean,
  IsDateString,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  Min,
} from "class-validator";

// ── Enumerable string sets (SQLite has no enums) ──
export const CAMPAIGN_TYPES = [
  "hero_banner",
  "flash_sale",
  "festival",
  "category",
  "sponsored_product",
  "brand",
  "video",
  "seasonal",
  "regional",
  "retailer",
] as const;

export const BANNER_TYPES = [
  "image",
  "video",
  "banner3d",
  "ai_personalized",
  "dynamic",
  "countdown",
  "festival",
  "collection",
] as const;

export const CAMPAIGN_STATUSES = [
  "draft",
  "pending",
  "approved",
  "rejected",
  "scheduled",
  "active",
  "paused",
  "archived",
] as const;

export const PLACEMENTS = ["hero", "strip", "category", "sidebar", "popup"] as const;

export const TRACK_EVENTS = ["impression", "click", "conversion"] as const;

export class CreateCampaignDto {
  @ApiProperty() @IsString() name: string;
  @ApiPropertyOptional({ enum: CAMPAIGN_TYPES })
  @IsOptional()
  @IsIn(CAMPAIGN_TYPES as unknown as string[])
  type?: string;
  @ApiPropertyOptional({ enum: BANNER_TYPES })
  @IsOptional()
  @IsIn(BANNER_TYPES as unknown as string[])
  bannerType?: string;
  @ApiPropertyOptional({ enum: CAMPAIGN_STATUSES })
  @IsOptional()
  @IsIn(CAMPAIGN_STATUSES as unknown as string[])
  status?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() headline?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() subheadline?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() image?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() videoUrl?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() ctaLabel?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() ctaHref?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() gradient?: string;
  @ApiPropertyOptional({ enum: PLACEMENTS })
  @IsOptional()
  @IsIn(PLACEMENTS as unknown as string[])
  placement?: string;
  @ApiPropertyOptional() @IsOptional() @IsInt() priority?: number;
  // Targeting — CSV strings (empty = everyone)
  @ApiPropertyOptional() @IsOptional() @IsString() regions?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() segments?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() categories?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() devices?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() productIds?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() sellerId?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() brand?: string;
  @ApiPropertyOptional() @IsOptional() @IsDateString() countdownTo?: string;
  @ApiPropertyOptional() @IsOptional() @IsNumber() @Min(0) budget?: number;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() abEnabled?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsDateString() startsAt?: string;
  @ApiPropertyOptional() @IsOptional() @IsDateString() endsAt?: string;
}

export class UpdateCampaignDto extends PartialType(CreateCampaignDto) {}

// ── Lifecycle action bodies ──
export class RejectCampaignDto {
  @ApiProperty() @IsString() reason: string;
}

export class ScheduleCampaignDto {
  @ApiPropertyOptional() @IsOptional() @IsDateString() startsAt?: string;
  @ApiPropertyOptional() @IsOptional() @IsDateString() endsAt?: string;
}

// ── Public tracking beacon ──
export class TrackCampaignDto {
  @ApiProperty({ enum: TRACK_EVENTS })
  @IsIn(TRACK_EVENTS as unknown as string[])
  event: string;
  @ApiPropertyOptional({ description: "Revenue for conversion events" })
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100_000_000)
  revenue?: number;
  @ApiPropertyOptional() @IsOptional() @IsString() variantId?: string;
}

// ── A/B variants ──
export class CreateVariantDto {
  @ApiPropertyOptional() @IsOptional() @IsString() label?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() headline?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() image?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() ctaLabel?: string;
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(0) weight?: number;
}

export class UpdateVariantDto extends PartialType(CreateVariantDto) {}
