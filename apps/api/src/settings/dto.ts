import { ApiProperty } from "@nestjs/swagger";
import { IsDefined } from "class-validator";

export class UpdateSettingDto {
  /** Arbitrary JSON value for the setting (boolean, number or object). */
  @ApiProperty({ description: "JSON value for the setting key" })
  @IsDefined()
  value: unknown;
}
