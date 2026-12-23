import { ApiProperty, ApiPropertyOptional, PartialType } from "@nestjs/swagger";
import { IsBoolean, IsIn, IsInt, IsOptional, IsString, Max, Min } from "class-validator";

export class CreateReleaseDto {
  @ApiProperty({ enum: ["windows", "mac", "android", "ios"] })
  @IsIn(["windows", "mac", "android", "ios"])
  platform: string;

  @ApiProperty({ example: "1.4.2" }) @IsString() version: string;

  @ApiPropertyOptional({ enum: ["stable", "beta"] })
  @IsOptional()
  @IsIn(["stable", "beta"])
  channel?: string;

  @ApiPropertyOptional() @IsOptional() @IsBoolean() mandatory?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsString() notes?: string;

  @ApiPropertyOptional({ minimum: 0, maximum: 100 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100)
  rolloutPct?: number;
}

export class UpdateReleaseDto extends PartialType(CreateReleaseDto) {}
