import { ApiProperty, ApiPropertyOptional, PartialType } from "@nestjs/swagger";
import { IsIn, IsOptional, IsString } from "class-validator";

// ── Enumerable string sets (SQLite has no enums) ──
export const SCHED_KINDS = [
  "campaign",
  "coupon",
  "discount",
  "sale",
  "notification",
  "email",
  "banner",
  "maintenance",
  "announcement",
  "product_launch",
] as const;

export const SCHED_ACTIONS = ["publish", "expire", "enable", "disable", "send"] as const;

export const RECURRENCES = ["none", "daily", "weekly", "monthly"] as const;

export const SCHED_STATUSES = [
  "scheduled",
  "running",
  "done",
  "failed",
  "cancelled",
] as const;

export class CreateJobDto {
  @ApiProperty() @IsString() name: string;
  @ApiPropertyOptional({ enum: SCHED_KINDS })
  @IsOptional()
  @IsIn(SCHED_KINDS as unknown as string[])
  kind?: string;
  @ApiPropertyOptional({ description: "Entity the job acts on" })
  @IsOptional()
  @IsString()
  refId?: string;
  @ApiPropertyOptional({ enum: SCHED_ACTIONS })
  @IsOptional()
  @IsIn(SCHED_ACTIONS as unknown as string[])
  action?: string;
  @ApiProperty({ description: "When the job runs (ISO date string)" })
  @IsString()
  runAt: string;
  @ApiPropertyOptional({ enum: RECURRENCES })
  @IsOptional()
  @IsIn(RECURRENCES as unknown as string[])
  recurrence?: string;
  @ApiPropertyOptional({ enum: SCHED_STATUSES })
  @IsOptional()
  @IsIn(SCHED_STATUSES as unknown as string[])
  status?: string;
  // Free-form detail — accepted as an object, stored as a JSON string.
  @ApiPropertyOptional({ type: Object, description: "Arbitrary JSON detail" })
  @IsOptional()
  payload?: Record<string, unknown>;
}

export class UpdateJobDto extends PartialType(CreateJobDto) {}
