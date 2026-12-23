import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { Type } from "class-transformer";
import { IsBoolean, IsInt, IsOptional, IsString, Max, Min } from "class-validator";

export class BlockIpDto {
  @ApiProperty({ example: "203.0.113.66" }) @IsString() ip: string;
  @ApiPropertyOptional() @IsOptional() @IsString() reason?: string;
}

export class EmergencyDto {
  @ApiProperty({ description: "Arm/disarm hardened emergency mode (marketplace stays online)" })
  @IsBoolean()
  on: boolean;

  @ApiPropertyOptional() @IsOptional() @IsString() note?: string;
}

export class ThreatLevelDto {
  @ApiProperty({ minimum: 1, maximum: 4 }) @IsInt() @Min(1) @Max(4) level: number;
  @ApiPropertyOptional() @IsOptional() @IsString() note?: string;
}

export class EventQueryDto {
  @ApiPropertyOptional({ minimum: 1 }) @IsOptional() @Type(() => Number) @IsInt() take?: number;
  @ApiPropertyOptional() @IsOptional() @IsString() kind?: string;
  @ApiPropertyOptional({ minimum: 1, maximum: 4 }) @IsOptional() @Type(() => Number) @IsInt() level?: number;
}
