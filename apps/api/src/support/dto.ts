import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { IsBoolean, IsIn, IsOptional, IsString, MaxLength, MinLength } from "class-validator";

export const COMPLAINT_CATEGORIES = ["delivery", "product", "payment", "refund", "other"] as const;
export const PRIORITIES = ["low", "medium", "high", "urgent"] as const;
export const STATUSES = ["open", "in_progress", "resolved", "closed"] as const;
export const COMPLAINT_TARGETS = ["admin", "seller"] as const;
/**
 * What a complaint attaches to.
 *
 * Orthogonal to `target` (who handles it) and `category` (what kind of problem
 * it is). Keeping them separate is what lets a seller pull up every complaint
 * about one product, and an operator separate "our checkout is broken" from
 * "this merchant let a customer down".
 */
export const COMPLAINT_SCOPES = ["general", "order", "product", "seller", "platform"] as const;

export class CreateComplaintDto {
  @ApiProperty() @IsString() subject: string;
  @ApiProperty() @IsString() message: string;
  @ApiPropertyOptional({ enum: COMPLAINT_CATEGORIES })
  @IsOptional()
  @IsIn(COMPLAINT_CATEGORIES as unknown as string[])
  category?: string;
  @ApiPropertyOptional({ enum: PRIORITIES })
  @IsOptional()
  @IsIn(PRIORITIES as unknown as string[])
  priority?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() orderId?: string;
  @ApiPropertyOptional({ enum: COMPLAINT_TARGETS })
  @IsOptional()
  @IsIn(COMPLAINT_TARGETS as unknown as string[])
  target?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() sellerId?: string;
  @ApiPropertyOptional({
    enum: COMPLAINT_SCOPES,
    description:
      "What the complaint is about, as distinct from who it is addressed to. " +
      "A faulty item is scope=product/target=seller; a broken checkout is " +
      "scope=platform/target=admin.",
  })
  @IsOptional()
  @IsIn(COMPLAINT_SCOPES as unknown as string[])
  scope?: string;
  /** Required when scope=product; the service rejects the pair otherwise. */
  @ApiPropertyOptional() @IsOptional() @IsString() productId?: string;
}

export class UpdateComplaintDto {
  @ApiPropertyOptional({ enum: STATUSES })
  @IsOptional()
  @IsIn(STATUSES as unknown as string[])
  status?: string;
  @ApiPropertyOptional({ enum: PRIORITIES })
  @IsOptional()
  @IsIn(PRIORITIES as unknown as string[])
  priority?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() response?: string;
}

export class ComplaintMessageDto {
  @ApiProperty({ description: "Reply text" })
  @IsString()
  @MinLength(1)
  @MaxLength(4000)
  body: string;

  @ApiPropertyOptional({
    description: "Staff-only private note. Ignored for non-staff callers.",
  })
  @IsOptional()
  @IsBoolean()
  internal?: boolean;
}

export class EscalateComplaintDto {
  @ApiPropertyOptional({ description: "Why the seller could not settle it" })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  reason?: string;
}

export class ComplaintStatusDto {
  @ApiProperty({ enum: STATUSES })
  @IsIn(STATUSES as unknown as string[])
  status: string;

  @ApiPropertyOptional({ description: "Note recorded on the thread with the change" })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  note?: string;
}
