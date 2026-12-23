import { ApiPropertyOptional } from "@nestjs/swagger";
import { IsOptional, IsString } from "class-validator";

export class CreateBackupDto {
  @ApiPropertyOptional({ description: "Human label for the snapshot" })
  @IsOptional()
  @IsString()
  label?: string;
}
