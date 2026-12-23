import { ApiPropertyOptional } from "@nestjs/swagger";
import { Type } from "class-transformer";
import { IsBooleanString, IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min } from "class-validator";

/**
 * Query parameters for the table browser.
 *
 * `filters` arrives as a JSON string because the grid supports several filters
 * at once with per-filter operators, which does not express cleanly in flat
 * query params. It is parsed and then validated field-by-field against the
 * column registry, so a malformed or hostile payload yields dropped filters
 * rather than a query.
 */
export class BrowseTableDto {
  @ApiPropertyOptional({ description: 'JSON array of {field, op, value}' })
  @IsOptional()
  @IsString()
  @MaxLength(4000)
  filters?: string;

  @ApiPropertyOptional({ description: "Free-text search across string columns" })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  search?: string;

  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(64) sortField?: string;

  @ApiPropertyOptional({ enum: ["asc", "desc"] })
  @IsOptional()
  @IsIn(["asc", "desc"])
  sortDirection?: "asc" | "desc";

  @ApiPropertyOptional({ default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @ApiPropertyOptional({ default: 50, maximum: 200 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(200)
  pageSize?: number;

  @ApiPropertyOptional({ description: "Include large columns such as embeddings" })
  @IsOptional()
  @IsBooleanString()
  includeBulky?: string;
}

export class UpdateRowFieldDto {
  @ApiPropertyOptional({ description: "Scalar column to change" })
  @IsString()
  @MaxLength(64)
  field: string;

  @ApiPropertyOptional({ description: "New value; coerced to the column's type" })
  value: unknown;
}
