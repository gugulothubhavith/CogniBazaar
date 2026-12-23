import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { extname, join } from "node:path";
import {
  CreateBucketCommand,
  GetObjectCommand,
  HeadBucketCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { Injectable, Logger, type OnModuleInit } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";

/**
 * Object storage for seller uploads and generated documents.
 *
 * Files previously went to `process.cwd()/uploads` on the API container's local
 * disk. That breaks in three ways once the platform is more than one process:
 * the files vanish when the container is replaced, a second API instance cannot
 * see what the first wrote, and nothing can sit behind a CDN.
 *
 * S3-compatible, so the same code path serves MinIO locally and AWS S3 or
 * Cloudflare R2 in production with only credentials changing.
 *
 * Falls back to local disk when `S3_ENDPOINT` is unset, so a checkout with no
 * Docker still works — with the caveats above.
 */

export interface StoredObject {
  /** Object key within the bucket, e.g. "uploads/ab12….png". */
  key: string;
  /** Browser-reachable URL. */
  url: string;
  size: number;
  mime: string;
}

/** Where a stored object came from — surfaced in health checks and logs. */
export type StorageBackend = "s3" | "disk";

@Injectable()
export class StorageService implements OnModuleInit {
  private readonly logger = new Logger("Storage");
  private readonly client: S3Client | null;
  private readonly bucket: string;
  private readonly publicUrl: string;
  /** Local-disk fallback root, used only when S3 is unconfigured. */
  private readonly diskRoot = join(process.cwd(), "uploads");

  constructor(private readonly config: ConfigService) {
    const endpoint = (config.get<string>("S3_ENDPOINT") ?? "").trim();
    this.bucket = (config.get<string>("S3_BUCKET") ?? "cognibazaar").trim();
    this.publicUrl = (config.get<string>("S3_PUBLIC_URL") ?? endpoint).replace(/\/$/, "");

    if (!endpoint) {
      this.client = null;
      this.logger.warn("S3_ENDPOINT not set — storing files on local disk (single-instance only)");
      return;
    }

    this.client = new S3Client({
      endpoint,
      region: config.get<string>("S3_REGION") ?? "us-east-1",
      credentials: {
        accessKeyId: config.get<string>("S3_ACCESS_KEY") ?? "",
        secretAccessKey: config.get<string>("S3_SECRET_KEY") ?? "",
      },
      // MinIO serves buckets as a path segment rather than a subdomain; real S3
      // accepts this style too, so it is safe for both.
      forcePathStyle: true,
    });
  }

  get backend(): StorageBackend {
    return this.client ? "s3" : "disk";
  }

  /** Create the bucket on first boot so a fresh environment needs no manual setup. */
  async onModuleInit(): Promise<void> {
    if (!this.client) return;
    try {
      await this.client.send(new HeadBucketCommand({ Bucket: this.bucket }));
      this.logger.log(`object storage ready (bucket "${this.bucket}")`);
    } catch {
      try {
        await this.client.send(new CreateBucketCommand({ Bucket: this.bucket }));
        this.logger.log(`created bucket "${this.bucket}"`);
      } catch (err) {
        this.logger.warn(`could not ensure bucket "${this.bucket}": ${(err as Error).message}`);
      }
    }
  }

  /**
   * Store bytes under `prefix/` with a random filename.
   *
   * The name is always generated, never derived from the client-supplied one:
   * a caller-controlled key would allow overwriting another seller's object or
   * escaping the prefix via `../`.
   */
  async put(
    prefix: string,
    body: Buffer,
    opts: { mime: string; originalName?: string; extension?: string },
  ): Promise<StoredObject> {
    const ext = (opts.extension ?? this.extensionOf(opts.originalName ?? "")).replace(/^\./, "");
    const name = `${randomBytes(16).toString("hex")}${ext ? `.${ext}` : ""}`;
    const key = `${prefix.replace(/^\/+|\/+$/g, "")}/${name}`;

    if (!this.client) return this.putOnDisk(key, body, opts.mime);

    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Body: body,
        ContentType: opts.mime,
        // Long cache: the key is random and content never changes under it.
        CacheControl: "public, max-age=31536000, immutable",
      }),
    );
    return {
      key,
      url: `${this.publicUrl}/${this.bucket}/${key}`,
      size: body.length,
      mime: opts.mime,
    };
  }

  /**
   * A time-limited URL for a private object (generated invoices, labels).
   *
   * Documents must not be permanently public: the key is guessable-adjacent and
   * an invoice carries a customer's name and address.
   */
  async signedUrl(key: string, expiresInSeconds = 300): Promise<string> {
    if (!this.client) return `${this.publicUrl}/${key}`;
    return getSignedUrl(this.client, new GetObjectCommand({ Bucket: this.bucket, Key: key }), {
      expiresIn: expiresInSeconds,
    });
  }

  /** Read an object back — used when re-serving a stored document. */
  async get(key: string): Promise<Buffer | null> {
    if (!this.client) {
      const path = join(this.diskRoot, key);
      return existsSync(path) ? readFileSync(path) : null;
    }
    try {
      const res = await this.client.send(new GetObjectCommand({ Bucket: this.bucket, Key: key }));
      const bytes = await res.Body?.transformToByteArray();
      return bytes ? Buffer.from(bytes) : null;
    } catch {
      return null;
    }
  }

  private putOnDisk(key: string, body: Buffer, mime: string): StoredObject {
    const path = join(this.diskRoot, key);
    mkdirSync(join(path, ".."), { recursive: true });
    writeFileSync(path, body);
    const base = (this.config.get<string>("PUBLIC_API_URL") ?? "http://localhost:4000").replace(
      /\/$/,
      "",
    );
    return { key, url: `${base}/api/uploads/${key}`, size: body.length, mime };
  }

  /** Sanitised extension: lowercase alphanumerics only, so a key can't be crafted. */
  private extensionOf(filename: string): string {
    return extname(filename)
      .replace(/^\./, "")
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "");
  }
}
