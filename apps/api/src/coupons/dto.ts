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

export const COUPON_TYPES = ["percent", "fixed", "free_shipping", "bxgy"] as const;
export const COUPON_SCOPES = ["orders", "subscriptions", "both"] as const;

export class CreateCouponDto {
  @ApiProperty() @IsString() code: string;
  @ApiPropertyOptional() @IsOptional() @IsString() description?: string;
  @ApiPropertyOptional({ enum: COUPON_TYPES })
  @IsOptional()
  @IsIn(COUPON_TYPES as unknown as string[])
  type?: string;
  @ApiPropertyOptional({ enum: COUPON_SCOPES, description: "Where the code can be redeemed" })
  @IsOptional()
  @IsIn(COUPON_SCOPES as unknown as string[])
  applicableTo?: string;
  @ApiPropertyOptional({ description: "Limit subscription coupons to one plan key" })
  @IsOptional()
  @IsString()
  planKey?: string;
  @ApiPropertyOptional() @IsOptional() @IsNumber() @Min(0) value?: number;
  @ApiPropertyOptional() @IsOptional() @IsNumber() @Min(0) minSubtotal?: number;
  @ApiPropertyOptional() @IsOptional() @IsNumber() @Min(0) maxDiscount?: number;
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(1) buyQty?: number;
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(1) getQty?: number;
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(1) usageLimit?: number;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() active?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsDateString() startsAt?: string;
  @ApiPropertyOptional() @IsOptional() @IsDateString() endsAt?: string;
}

export class UpdateCouponDto extends PartialType(CreateCouponDto) {}

export class ValidateCouponDto {
  @ApiProperty() @IsString() code: string;
  @ApiProperty({ description: "Cart subtotal in ₹" }) @IsNumber() @Min(0) subtotal: number;
  @ApiPropertyOptional({ description: "Total item count in cart" })
  @IsOptional()
  @IsInt()
  @Min(0)
  itemCount?: number;
}
