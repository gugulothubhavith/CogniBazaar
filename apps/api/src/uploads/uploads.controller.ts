import {
  BadRequestException,
  Controller,
  Post,
  Req,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { ApiBearerAuth, ApiConsumes, ApiTags } from "@nestjs/swagger";
import type { Request } from "express";
import { JwtAuthGuard } from "../common/guards/jwt-auth.guard";
import {
  type UploadedFileLike,
  UploadsService,
  uploadInterceptorOptions,
} from "./uploads.service";

@ApiTags("uploads")
@Controller("uploads")
export class UploadsController {
  constructor(private readonly uploads: UploadsService) {}

  /**
   * Upload a single file (image or short video). Any authenticated user
   * (sellers and admins) may upload. Saved to local disk and served back as an
   * absolute URL at /api/uploads/<filename>.
   */
  @ApiBearerAuth()
  @ApiConsumes("multipart/form-data")
  @UseGuards(JwtAuthGuard)
  @Post()
  @UseInterceptors(FileInterceptor("file", uploadInterceptorOptions))
  upload(@UploadedFile() file: UploadedFileLike | undefined) {
    if (!file) {
      throw new BadRequestException("No file uploaded (expected multipart field 'file').");
    }
    // The absolute URL now comes from object storage, so the request no longer
    // has to be inspected to build one.
    return this.uploads.save(file);
  }
}
