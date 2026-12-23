import { ApiProperty } from "@nestjs/swagger";
import { Type } from "class-transformer";
import { ArrayMaxSize, IsArray, IsIn, IsString, MaxLength, ValidateNested } from "class-validator";

export class ChatTurnDto {
  @ApiProperty({ enum: ["user", "assistant"] })
  @IsIn(["user", "assistant"])
  role: "user" | "assistant";

  @ApiProperty()
  @IsString()
  @MaxLength(4000)
  content: string;
}

export class AssistantDto {
  @ApiProperty({ type: [ChatTurnDto], description: "Conversation so far (oldest first)." })
  @IsArray()
  @ArrayMaxSize(30)
  @ValidateNested({ each: true })
  @Type(() => ChatTurnDto)
  messages: ChatTurnDto[];
}

export class CopilotDto {
  @ApiProperty({ description: 'Natural-language shopping goal, e.g. "gaming setup under ₹50,000".' })
  @IsString()
  @MaxLength(500)
  prompt: string;
}
