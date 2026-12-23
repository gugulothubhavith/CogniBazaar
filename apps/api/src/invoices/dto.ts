import { ApiProperty, ApiPropertyOptional, PartialType } from "@nestjs/swagger";
import { IsIn, IsInt, IsNumber, IsOptional, IsString, Min } from "class-validator";

export const INVOICE_STATUSES = ["paid", "due", "refunded"] as const;

export class CreateInvoiceDto {
  @ApiProperty() @IsString() number: string;
  @ApiProperty() @IsString() orderId: string;
  @ApiProperty() @IsString() userId: string;
  @ApiProperty() @IsNumber() @Min(0) subtotal: number;
  @ApiPropertyOptional() @IsOptional() @IsNumber() @Min(0) taxRate?: number;
  @ApiPropertyOptional() @IsOptional() @IsNumber() @Min(0) cgst?: number;
  @ApiPropertyOptional() @IsOptional() @IsNumber() @Min(0) sgst?: number;
  @ApiProperty() @IsNumber() @Min(0) total: number;
  @ApiPropertyOptional({ enum: INVOICE_STATUSES })
  @IsOptional()
  @IsIn(INVOICE_STATUSES as unknown as string[])
  status?: string;
}

export class UpdateInvoiceDto extends PartialType(CreateInvoiceDto) {}

// Query filter for the invoice list.
export class InvoiceQueryDto {
  @ApiPropertyOptional({ enum: INVOICE_STATUSES })
  @IsOptional()
  @IsIn(INVOICE_STATUSES as unknown as string[])
  status?: string;
  @ApiPropertyOptional({ description: "Max rows to return" })
  @IsOptional()
  @IsInt()
  @Min(1)
  take?: number;
}
