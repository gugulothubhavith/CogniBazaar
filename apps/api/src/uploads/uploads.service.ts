import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync } from "node:fs";
import { extname, join } from "node:path";
import { BadRequestException, Injectable } from "@nestjs/common";
import type { MulterOptions } from "@nestjs/platform-express/multer/interfaces/multer-options.interface";
import { StorageService } from "../storage/storage.service";
// multer ships no bundled type declarations and @types/multer isn't installed in
// this workspace, so require() it (its runtime is provided by @nestjs/platform-express)
// and type its helpers locally instead of pulling in `any` at the import site.
// biome-ignore lint/style/useNodejsImportProtocol: external CJS package, not a node builtin
// eslint-disable-next-line @typescript-eslint/no-var-requires
const multer = require("multer") as {
  memoryStorage: () => MulterOptions["storage"];
};

interface MulterFile {
  originalname: string;
  mimetype: string;
}

/** Absolute path to the on-disk uploads directory (resolved at runtime). */
export const UPLOADS_DIR = join(process.cwd(), "uploads");

/**
 * Allowed file extensions (lowercased, without the leading dot). Images plus a
 * couple of video formats so the admin can upload short banner clips.
 */
// NOTE: SVG is intentionally NOT allowed — SVGs can carry inline <script> and,
// served same-origin, become a stored-XSS vector. Raster/video formats only.
const ALLOWED_EXTENSIONS = new Set(["png", "jpg", "jpeg", "webp", "gif", "avif", "mp4", "webm"]);

/** ~8MB upload ceiling. */
export const MAX_UPLOAD_BYTES = 8 * 1024 * 1024;

/** Minimal multer file shape — avoids depending on global Express.Multer typings. */
export interface UploadedFileLike {
  /** In-memory contents (multer memoryStorage). */
  buffer: Buffer;
  size: number;
  mimetype: string;
  originalname: string;
}

/** Sanitize an extension: strip the dot, lowercase, keep only a–z/0–9. */
function sanitizeExtension(filename: string): string {
  return extname(filename)
    .replace(/^\./, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

/** Ensure the uploads directory exists (used at boot and on first write). */
function ensureUploadsDir(): void {
  if (!existsSync(UPLOADS_DIR)) {
    mkdirSync(UPLOADS_DIR, { recursive: true });
  }
}

/**
 * Buffer the upload in memory so it can be handed to object storage.
 *
 * Previously this wrote straight to the API container's local disk, which meant
 * files disappeared when the container was replaced and a second API instance
 * could not see what the first had written. The 8MB ceiling below keeps memory
 * buffering safe.
 */
const uploadStorage = multer.memoryStorage();

/** Reject anything that isn't a whitelisted image/video by extension + mimetype. */
function uploadFileFilter(
  _req: unknown,
  file: MulterFile,
  cb: (error: Error | null, acceptFile: boolean) => void,
): void {
  const ext = sanitizeExtension(file.originalname);
  const mimeOk =
    (file.mimetype.startsWith("image/") || file.mimetype.startsWith("video/")) &&
    file.mimetype !== "image/svg+xml";
  if (!ALLOWED_EXTENSIONS.has(ext) || !mimeOk) {
    cb(new BadRequestException(`Unsupported file type: .${ext || "?"} (${file.mimetype})`), false);
    return;
  }
  cb(null, true);
}

/** Multer interceptor options reused by the controller. */
export const uploadInterceptorOptions: MulterOptions = {
  storage: uploadStorage,
  fileFilter: uploadFileFilter,
  limits: { fileSize: MAX_UPLOAD_BYTES },
};

@Injectable()
export class UploadsService {
  constructor(private readonly storage: StorageService) {}

  /**
   * Persist an uploaded file and return its public URL.
   *
   * Goes to S3-compatible object storage when configured, otherwise to local
   * disk. The stored key is always randomly generated — never derived from the
   * client-supplied filename, which would allow overwriting another seller's
   * object or escaping the prefix with `../`.
   */
  async save(
    file: UploadedFileLike,
  ): Promise<{ url: string; filename: string; size: number; mime: string }> {
    const stored = await this.storage.put("uploads", file.buffer, {
      mime: file.mimetype,
      originalName: file.originalname,
    });
    return {
      url: stored.url,
      filename: stored.key.split("/").pop() ?? stored.key,
      size: stored.size,
      mime: stored.mime,
    };
  }
}
