import { Module } from "@nestjs/common";
import { DocumentsController } from "./documents.controller";
import { DocumentsService } from "./documents.service";
import { PdfService } from "./pdf.service";
import { SignService } from "./sign.service";
import { VerifyController } from "./verify.controller";

// Self-contained documents + AWB + verification module.
// Exports DocumentsService so Orders/Sellers modules can trigger doc generation.
@Module({
  controllers: [DocumentsController, VerifyController],
  providers: [DocumentsService, PdfService, SignService],
  exports: [DocumentsService],
})
export class DocumentsModule {}
