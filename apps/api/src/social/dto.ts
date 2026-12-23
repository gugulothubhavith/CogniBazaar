import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import {
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsIn,
  IsOptional,
  IsString,
} from "class-validator";

export const FOLLOW_KINDS = ["seller", "brand", "creator"] as const;

// ── Follow graph ──
export class FollowDto {
  @ApiProperty({ enum: FOLLOW_KINDS })
  @IsIn(FOLLOW_KINDS as unknown as string[])
  kind: string;

  @ApiProperty() @IsString() targetId: string;

  @ApiPropertyOptional() @IsOptional() @IsString() targetName?: string;
}

export class FollowCheckDto {
  @ApiProperty({ enum: FOLLOW_KINDS })
  @IsIn(FOLLOW_KINDS as unknown as string[])
  kind: string;

  @ApiProperty() @IsString() targetId: string;
}

// ── Collections ──
export class CreateCollectionDto {
  @ApiProperty() @IsString() name: string;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @IsString({ each: true })
  productIds?: string[];
}

export class UpdateCollectionDto {
  @ApiPropertyOptional() @IsOptional() @IsString() name?: string;

  @ApiPropertyOptional() @IsOptional() @IsBoolean() isPublic?: boolean;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @IsString({ each: true })
  productIds?: string[];
}
