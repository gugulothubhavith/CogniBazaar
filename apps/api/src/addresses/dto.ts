import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { IsBoolean, IsIn, IsOptional, IsString, Length, Matches, MinLength } from "class-validator";
import { GST_STATE_NAMES } from "../settings/company.config";

/**
 * `state` is validated against the GST state list rather than accepted as free
 * text. The tax split on every invoice is decided by comparing this value with
 * the company's place of supply — "karnataka", "KA" and "Bangalore" would all
 * fail that comparison and quietly produce a CGST/SGST invoice for what was
 * actually an interstate sale.
 */
export class CreateAddressDto {
  @ApiProperty({ example: "Home" }) @IsString() @MinLength(1) label: string;
  @ApiProperty({ example: "Aarav Sharma" }) @IsString() @MinLength(2) name: string;
  @ApiProperty({ example: "+91 98765 43210" }) @IsString() @MinLength(8) phone: string;
  @ApiProperty({ example: "221B Residency Rd, Shanthala Nagar" })
  @IsString()
  @MinLength(5)
  line: string;
  @ApiProperty({ example: "Bengaluru" }) @IsString() @MinLength(2) city: string;
  @ApiProperty({ example: "Karnataka", enum: GST_STATE_NAMES })
  @IsIn(GST_STATE_NAMES, { message: "state must be an Indian state or union territory" })
  state: string;
  @ApiProperty({ example: "560025" })
  @IsString()
  @Length(6, 6)
  @Matches(/^\d{6}$/, { message: "pincode must be a 6-digit number" })
  pincode: string;
  @ApiPropertyOptional({ default: false }) @IsOptional() @IsBoolean() isDefault?: boolean;
}

export class UpdateAddressDto {
  @ApiPropertyOptional() @IsOptional() @IsString() @MinLength(1) label?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MinLength(2) name?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MinLength(8) phone?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MinLength(5) line?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MinLength(2) city?: string;
  @ApiPropertyOptional({ enum: GST_STATE_NAMES })
  @IsOptional()
  @IsIn(GST_STATE_NAMES, { message: "state must be an Indian state or union territory" })
  state?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Length(6, 6)
  @Matches(/^\d{6}$/, { message: "pincode must be a 6-digit number" })
  pincode?: string;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() isDefault?: boolean;
}
