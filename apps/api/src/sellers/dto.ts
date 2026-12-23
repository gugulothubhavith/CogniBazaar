import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { IsBoolean, IsIn, IsInt, IsNumber, IsOptional, IsString, Min } from "class-validator";

export const SELLER_STATUSES = ["pending", "approved", "rejected", "suspended"] as const;
export const SELLER_TIERS = ["bronze", "silver", "gold", "platinum"] as const;

// ── Admin: update admin-editable seller fields ──
export class AdminUpdateSellerDto {
  @ApiPropertyOptional({ enum: SELLER_TIERS })
  @IsOptional()
  @IsIn(SELLER_TIERS as unknown as string[])
  tier?: string;
  @ApiPropertyOptional() @IsOptional() @IsNumber() @Min(0) commissionPct?: number;
  @ApiPropertyOptional() @IsOptional() @IsString() categorySlug?: string;
  @ApiPropertyOptional() @IsOptional() @IsNumber() @Min(0) rating?: number;
  @ApiPropertyOptional({ enum: SELLER_STATUSES })
  @IsOptional()
  @IsIn(SELLER_STATUSES as unknown as string[])
  status?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() name?: string;
}

export class SellerQueryDto {
  @ApiPropertyOptional({ enum: SELLER_STATUSES })
  @IsOptional()
  @IsIn(SELLER_STATUSES as unknown as string[])
  status?: string;
}

export class SellerStatusDto {
  @ApiProperty({ enum: SELLER_STATUSES })
  @IsIn(SELLER_STATUSES as unknown as string[])
  status: string;
  // Generic reason shown to the seller (used for rejected & suspended).
  @ApiPropertyOptional() @IsOptional() @IsString() reason?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() rejectReason?: string; // legacy alias
  // Suspension length in days; 0/omitted = permanent ("full time").
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(0) suspendDays?: number;
}

// ── Admin↔seller messaging ──
export const MESSAGE_KINDS = ["message", "notice"] as const;
export class SellerMessageDto {
  @ApiProperty() @IsString() body: string;
  @ApiPropertyOptional({ enum: MESSAGE_KINDS })
  @IsOptional()
  @IsIn(MESSAGE_KINDS as unknown as string[])
  kind?: string;
}

export class ChatToggleDto {
  @ApiProperty() @IsBoolean() enabled: boolean;
}

export class OrderQueryDto {
  @ApiPropertyOptional() @IsOptional() @IsString() status?: string;
}

// ── Seller self-service: update own profile (no status/tier/commission) ──
export class UpdateMySellerDto {
  @ApiPropertyOptional() @IsOptional() @IsString() name?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() description?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() logo?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() banner?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() phone?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() email?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() region?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() addressLine?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() city?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() state?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() pincode?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() gstin?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() pan?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() website?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() bankName?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() bankAccount?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() ifsc?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() categorySlug?: string;
}

export class RejectOrderDto {
  @ApiProperty() @IsString() reason: string;
}

// Fulfilment statuses a seller may advance their own accepted order to.
// "delivered" stays admin-only so delivery confirmation is independent.
export const SELLER_ORDER_STATUSES = ["shipped", "out_for_delivery"] as const;
export class SellerOrderStatusDto {
  @ApiProperty({ enum: SELLER_ORDER_STATUSES })
  @IsIn(SELLER_ORDER_STATUSES as unknown as string[])
  status: string;
}

export class ComplaintReplyDto {
  @ApiProperty() @IsString() message: string;
}

// ── AI tool payloads (deterministic, no external API) ──
export class AiDescribeDto {
  @ApiProperty() @IsString() title: string;
  @ApiPropertyOptional() @IsOptional() @IsString() brand?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() category?: string;
}

export class AiSeoDto {
  @ApiProperty() @IsString() title: string;
}

export class AiPriceDto {
  @ApiProperty() @IsNumber() @Min(0) price: number;
  @ApiProperty() @IsNumber() @Min(0) mrp: number;
  @ApiPropertyOptional() @IsOptional() @IsString() category?: string;
}
