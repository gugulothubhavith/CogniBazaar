import { ApiProperty } from "@nestjs/swagger";
import { IsString, Length, MaxLength } from "class-validator";

export class TwoFactorTokenDto {
  @ApiProperty({ example: "123456", description: "6-digit TOTP code from the authenticator app." })
  @IsString()
  @Length(6, 8)
  token: string;
}

/** Rename a device so a list of identical browser strings becomes tellable apart. */
export class DeviceLabelDto {
  @ApiProperty({ example: "My work laptop" })
  @IsString()
  @MaxLength(60)
  label: string;
}
