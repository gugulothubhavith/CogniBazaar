import { Controller, Get, Param } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { DocumentsService } from "./documents.service";

// PUBLIC verification portal — resolves to /api/verify/:hash (no guards).
@ApiTags("verify")
@Controller("verify")
export class VerifyController {
  constructor(private readonly documents: DocumentsService) {}

  @Get(":hash")
  verify(@Param("hash") hash: string) {
    return this.documents.verify(hash);
  }
}
