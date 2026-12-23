import { ApiProperty, ApiPropertyOptional, PartialType } from "@nestjs/swagger";
import { IsBoolean, IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min } from "class-validator";

export const CHANNELS = ["in_app", "email", "push", "sms", "whatsapp"] as const;
export const TEMPLATE_CATEGORIES = ["transactional", "promotional"] as const;

export class CreateTemplateDto {
  @ApiProperty() @IsString() key: string;
  @ApiProperty() @IsString() name: string;
  @ApiPropertyOptional({ enum: CHANNELS })
  @IsOptional()
  @IsIn(CHANNELS as unknown as string[])
  channel?: string;
  @ApiPropertyOptional({ enum: TEMPLATE_CATEGORIES })
  @IsOptional()
  @IsIn(TEMPLATE_CATEGORIES as unknown as string[])
  category?: string;
  @ApiProperty() @IsString() subject: string;
  @ApiProperty() @IsString() body: string;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() active?: boolean;
}

export class UpdateTemplateDto extends PartialType(CreateTemplateDto) {}

export class BroadcastDto {
  @ApiProperty() @IsString() title: string;
  @ApiProperty() @IsString() body: string;
  @ApiPropertyOptional({ enum: CHANNELS })
  @IsOptional()
  @IsIn(CHANNELS as unknown as string[])
  channel?: string;
  @ApiPropertyOptional({ description: "order | promo | system | security" })
  @IsOptional()
  @IsString()
  type?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() href?: string;
  @ApiPropertyOptional({ description: "Target a single user; omit to broadcast to all" })
  @IsOptional()
  @IsString()
  userId?: string;
}

/**
 * Notification preference patch.
 *
 * Every field optional so the UI can PATCH a single toggle. Quiet-hour minutes
 * are bounded to a real day — an out-of-range value would make the wrap-around
 * comparison behave unpredictably.
 */
export class UpdatePreferencesDto {
  @ApiPropertyOptional() @IsOptional() @IsBoolean() emailEnabled?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() smsEnabled?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() pushEnabled?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() whatsappEnabled?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() inAppEnabled?: boolean;

  @ApiPropertyOptional() @IsOptional() @IsBoolean() ordersTopic?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() priceAlerts?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() backInStock?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() dealsTopic?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() recommendations?: boolean;

  @ApiPropertyOptional() @IsOptional() @IsBoolean() quietHoursEnabled?: boolean;
  @ApiPropertyOptional({ minimum: 0, maximum: 1439 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(1439)
  quietStartMinute?: number;
  @ApiPropertyOptional({ minimum: 0, maximum: 1439 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(1439)
  quietEndMinute?: number;

  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(64) timezone?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(12) locale?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(6) currency?: string;
}
