import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsEmail,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from "class-validator";

export class CreateStaffDto {
  @ApiProperty({ example: "priya@cognibazaar.com" }) @IsEmail() email: string;
  @ApiProperty({ example: "Priya Nair" }) @IsString() @MinLength(2) @MaxLength(80) name: string;
  @ApiProperty({ description: "StaffRole id" }) @IsString() roleId: string;
  @ApiPropertyOptional({ example: "Customer Operations" })
  @IsOptional()
  @IsString()
  @MaxLength(60)
  department?: string;
}

export class UpdateStaffDto {
  @ApiPropertyOptional({ description: "Move the staff member to a different role" })
  @IsOptional()
  @IsString()
  roleId?: string;

  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(60) department?: string;

  @ApiPropertyOptional({ description: "Suspend or restore control-plane access" })
  @IsOptional()
  @IsBoolean()
  suspended?: boolean;
}

export class CreateRoleDto {
  @ApiProperty({ example: "returns_desk" }) @IsString() @MinLength(2) @MaxLength(40) key: string;
  @ApiProperty({ example: "Returns Desk" }) @IsString() @MinLength(2) @MaxLength(60) name: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(240) description?: string;
  @ApiProperty({ type: [String], example: ["orders:read", "refunds:write"] })
  @IsArray()
  @ArrayMaxSize(200)
  @IsString({ each: true })
  permissions: string[];
}

export class UpdateRoleDto {
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(60) name?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(240) description?: string;
  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(200)
  @IsString({ each: true })
  permissions?: string[];
}
