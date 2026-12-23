import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import {
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Min,
} from "class-validator";

export const PLAN_KEYS = ["business_seller", "ai_cogni"] as const;

/** Verify a Razorpay subscription checkout callback. */
export class VerifySubscriptionDto {
  @ApiProperty() @IsString() razorpayOrderId: string;
  @ApiProperty() @IsString() razorpayPaymentId: string;
  @ApiProperty() @IsString() razorpaySignature: string;
}
export const PLAN_TIERS = ["monthly", "half_yearly", "yearly"] as const;

/** Seller buys/renews a plan at a billing tier (optionally with a coupon). */
export class CheckoutDto {
  @ApiProperty({ enum: PLAN_KEYS })
  @IsIn(PLAN_KEYS as unknown as string[])
  planKey: string;

  @ApiProperty({ enum: PLAN_TIERS })
  @IsIn(PLAN_TIERS as unknown as string[])
  tier: string;

  @ApiPropertyOptional({ description: "Subscription coupon code" })
  @IsOptional()
  @IsString()
  couponCode?: string;
}

/** Admin edits a plan's pricing, features and on/off state. */
export class UpdatePlanDto {
  @ApiPropertyOptional() @IsOptional() @IsString() name?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() description?: string;
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(0) priceMonthly?: number;
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(0) priceHalf?: number;
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(0) priceYearly?: number;
  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  features?: string[];
  @ApiPropertyOptional() @IsOptional() @IsBoolean() enabled?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() required?: boolean;
}

/** Preview the price for a plan/tier (+ optional coupon) before paying. */
export class QuoteDto {
  @ApiProperty({ enum: PLAN_KEYS })
  @IsIn(PLAN_KEYS as unknown as string[])
  planKey: string;

  @ApiProperty({ enum: PLAN_TIERS })
  @IsIn(PLAN_TIERS as unknown as string[])
  tier: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  couponCode?: string;
}
