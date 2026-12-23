import { ApiPropertyOptional } from "@nestjs/swagger";
import { Type } from "class-transformer";
import { IsIn, IsInt, IsISO8601, IsOptional, Max, Min } from "class-validator";

export class RangeDto {
  @ApiPropertyOptional({ description: "Start of the window (ISO date). Defaults to 30 days ago." })
  @IsOptional()
  @IsISO8601()
  from?: string;

  @ApiPropertyOptional({ description: "End of the window (ISO date). Defaults to now." })
  @IsOptional()
  @IsISO8601()
  to?: string;

  @ApiPropertyOptional({ description: "Window length in days when from/to are omitted.", default: 30 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  // Capped: an unbounded window would scan the whole order history on every
  // dashboard load, and no operator reads a 10-year daily series.
  @Max(365)
  days?: number;
}

export class BreakdownDto extends RangeDto {
  @ApiPropertyOptional({ description: "Rows per breakdown table.", default: 10 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  limit?: number;
}

export class CohortDto {
  @ApiPropertyOptional({ description: "Months of retention to report.", default: 6 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(12)
  months?: number;
}

export class ExportDto extends RangeDto {
  @ApiPropertyOptional({
    description: "Which dataset to export.",
    enum: ["revenue", "categories", "brands", "sellers", "products", "payments"],
  })
  @IsOptional()
  @IsIn(["revenue", "categories", "brands", "sellers", "products", "payments"])
  dataset?: string;
}
