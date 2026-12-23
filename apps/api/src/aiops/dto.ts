import { ApiPropertyOptional } from "@nestjs/swagger";
import { Type } from "class-transformer";
import { IsIn, IsInt, IsObject, IsOptional, IsString } from "class-validator";

// Ingested by web/admin error boundaries (no auth) — keep permissive.
export class FrontendErrorDto {
  @ApiPropertyOptional({ enum: ["web", "admin"] })
  @IsOptional()
  @IsIn(["web", "admin"])
  app?: "web" | "admin";

  @ApiPropertyOptional({ description: "Error kind: js_error | api_failure | render" })
  @IsOptional()
  @IsString()
  kind?: string;

  @ApiPropertyOptional()
  @IsString()
  message: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  url?: string;

  @ApiPropertyOptional({ description: "Free-form meta (stack, status, etc.)" })
  @IsOptional()
  @IsObject()
  meta?: Record<string, unknown>;
}

export class SeriesQueryDto {
  @ApiPropertyOptional({ description: "Agent key filter" })
  @IsOptional()
  @IsString()
  agent?: string;

  @ApiPropertyOptional({ default: 60 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  take?: number;
}

export class LogQueryDto {
  @ApiPropertyOptional({ default: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  take?: number;

  @ApiPropertyOptional({ enum: ["info", "warn", "error"] })
  @IsOptional()
  @IsIn(["info", "warn", "error"])
  level?: "info" | "warn" | "error";
}
