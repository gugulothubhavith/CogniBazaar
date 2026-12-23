import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { IsInt, IsOptional, IsString, Min } from "class-validator";

export class CreateAlertDto {
  @ApiProperty() @IsString() productId: string;
  @ApiProperty({ description: "Notify when the price falls to or below this (₹)" })
  @IsInt()
  @Min(1)
  targetPrice: number;
  @ApiPropertyOptional({ description: "Comma-separated channels: in_app,email,sms,push,whatsapp" })
  @IsOptional()
  @IsString()
  channels?: string;
}
