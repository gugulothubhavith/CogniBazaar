import { ApiProperty, ApiPropertyOptional, PartialType } from "@nestjs/swagger";
import {
  IsBoolean,
  IsDateString,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  Min,
} from "class-validator";

export class CreateAdDto {
  @ApiProperty() @IsString() title: string;
  @ApiPropertyOptional() @IsOptional() @IsString() subtitle?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() emoji?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() image?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() href?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() gradient?: string;
  @ApiPropertyOptional({ enum: ["home", "category"] }) @IsOptional() @IsString() placement?: string;
  @ApiPropertyOptional({ minimum: 1, maximum: 8 }) @IsOptional() @IsInt() @Min(1) @Max(8) column?: number;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() active?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsInt() sortOrder?: number;
}

export class UpdateAdDto extends PartialType(CreateAdDto) {}

export class UpsertFlagDto {
  @ApiProperty() @IsString() key: string;
  @ApiPropertyOptional() @IsOptional() @IsString() description?: string;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() enabled?: boolean;
}

export class SetFlagDto {
  @ApiProperty() @IsBoolean() enabled: boolean;
}

// ── Banners (hero/strip, with optional scheduling) ──
export class CreateBannerDto {
  @ApiProperty() @IsString() title: string;
  @ApiPropertyOptional() @IsOptional() @IsString() subtitle?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() image?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() href?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() cta?: string;
  @ApiPropertyOptional({ enum: ["hero", "strip", "category"] })
  @IsOptional()
  @IsString()
  placement?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() gradient?: string;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() active?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsInt() sortOrder?: number;
  @ApiPropertyOptional({ description: "ISO date — banner shows from this time" })
  @IsOptional()
  @IsDateString()
  startsAt?: string;
  @ApiPropertyOptional({ description: "ISO date — banner hides after this time" })
  @IsOptional()
  @IsDateString()
  endsAt?: string;
}

export class UpdateBannerDto extends PartialType(CreateBannerDto) {}

// ── Moderation ──
export class ModerateReviewDto {
  @ApiProperty({ enum: ["approved", "rejected"] })
  @IsIn(["approved", "rejected"])
  status: string;
}
