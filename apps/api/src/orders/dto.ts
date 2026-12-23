import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { Type } from "class-transformer";
import { IsArray, IsIn, IsInt, IsOptional, IsString, Max, Min, ValidateNested } from "class-validator";

export class OrderItemDto {
  @ApiProperty() @IsString() productId: string;
  // Cap per-line quantity so a client can't request an absurd amount (DoS / oversell probe).
  @ApiProperty({ minimum: 1, maximum: 99 }) @IsInt() @Min(1) @Max(99) qty: number;
}

export class CreateOrderDto {
  @ApiProperty({ type: [OrderItemDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => OrderItemDto)
  items: OrderItemDto[];

  @ApiPropertyOptional() @IsOptional() @IsString() addressId?: string;

  @ApiPropertyOptional({ description: "Storefront coupon code to apply to this order" })
  @IsOptional()
  @IsString()
  couponCode?: string;

  @ApiPropertyOptional({ description: "Payment method", default: "razorpay" })
  @IsOptional()
  @IsString()
  paymentMethod?: string;
}

export class OrderStatusDto {
  @ApiProperty({
    enum: ["placed", "packed", "shipped", "out_for_delivery", "delivered", "cancelled"],
  })
  @IsIn(["placed", "packed", "shipped", "out_for_delivery", "delivered", "cancelled"])
  status: string;
}
