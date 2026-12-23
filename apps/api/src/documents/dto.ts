import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { Type } from "class-transformer";
import { IsIn, IsInt, IsObject, IsOptional, IsString, Min } from "class-validator";
import { DOC_TYPES } from "./company";

// Body for POST /documents/issue.
export class IssueDocumentDto {
  @ApiProperty({ enum: DOC_TYPES })
  @IsIn(DOC_TYPES as unknown as string[])
  type: string;

  @ApiPropertyOptional() @IsOptional() @IsString() orderId?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() shipmentId?: string;

  @ApiPropertyOptional({ description: "Arbitrary extras (reason, amount, productName…)" })
  @IsOptional()
  @IsObject()
  extra?: Record<string, unknown>;
}

// Query filter for the admin document list.
export class DocumentQueryDto {
  @ApiPropertyOptional() @IsOptional() @IsString() status?: string;

  @ApiPropertyOptional({ enum: DOC_TYPES })
  @IsOptional()
  @IsIn(DOC_TYPES as unknown as string[])
  type?: string;

  @ApiPropertyOptional({ description: "Max rows to return" })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  take?: number;
}
