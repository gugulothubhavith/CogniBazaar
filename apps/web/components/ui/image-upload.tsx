"use client";

import { ImageOff, Loader2, Upload, X } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { uploadFile } from "@/lib/api";
import { cn } from "@/lib/utils";

/**
 * URL text input + "Upload" button that POSTs the chosen file to /api/uploads
 * (Bearer auth) and fills the value with the returned absolute URL. Shows a
 * thumbnail preview. Drop-in replacement for "image link" inputs.
 */

/**
 * Mirrors the server's allow-list in `uploads.service.ts`.
 *
 * `accept="image/*"` used to be the only filter, which is strictly wider than
 * what the API accepts: an iPhone's photo picker offers HEIC, the file uploads,
 * and the server then rejects it with "Unsupported file type: .heic". Naming the
 * extensions greys the rest out in the picker instead.
 *
 * SVG is deliberately absent — it is a stored-XSS vector and the API refuses it.
 */
const ACCEPTED_EXTENSIONS = ["png", "jpg", "jpeg", "webp", "gif", "avif", "mp4", "webm"] as const;
const ACCEPT_ATTR = ACCEPTED_EXTENSIONS.map((e) => `.${e}`).join(",");

/** Must match MAX_UPLOAD_BYTES on the server. */
const MAX_UPLOAD_BYTES = 8 * 1024 * 1024;

const formatMb = (bytes: number) => `${(bytes / (1024 * 1024)).toFixed(1)}MB`;

/**
 * Only render a preview once the value could actually resolve.
 *
 * Every keystroke in the URL field re-pointed the <img> at a half-typed string,
 * which fired onError and flashed the "broken image" icon on and off as the
 * seller typed.
 */
function looksLoadable(value: string): boolean {
  const v = value.trim();
  return v.startsWith("/") || /^https?:\/\/\S+$/i.test(v);
}

export function ImageUpload({
  value,
  onChange,
  label,
  placeholder = "Paste image URL or upload",
  className,
}: {
  value: string;
  onChange: (url: string) => void;
  label?: string;
  placeholder?: string;
  className?: string;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [broken, setBroken] = useState(false);

  const onPick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    // Checked here rather than left to the server. A photo straight off a phone
    // camera is routinely 10MB+; uploading all of it over mobile data only to be
    // told "File too large" wastes the transfer and reads as a hang.
    if (file.size > MAX_UPLOAD_BYTES) {
      toast.error(`That image is ${formatMb(file.size)}`, {
        description: `The limit is ${formatMb(MAX_UPLOAD_BYTES)}. Try a smaller version.`,
      });
      return;
    }
    const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
    if (!(ACCEPTED_EXTENSIONS as readonly string[]).includes(ext)) {
      toast.error(`.${ext || "?"} files aren't supported`, {
        description: `Use ${ACCEPTED_EXTENSIONS.slice(0, 5).join(", ")} or webm/mp4.`,
      });
      return;
    }

    setBusy(true);
    try {
      const { url } = await uploadFile(file);
      setBroken(false);
      onChange(url);
      toast.success("Image uploaded");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setBusy(false);
    }
  };

  const showPreview = looksLoadable(value) && !broken;

  return (
    <div className={cn("min-w-0 space-y-2", className)}>
      {label && <p className="text-xs font-medium text-muted-foreground">{label}</p>}
      {/* Wraps rather than forcing a thumbnail, a URL field and two buttons onto
          one line — at 390px that left the input about 60px wide. */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="grid size-12 shrink-0 place-items-center overflow-hidden rounded-lg border border-border bg-secondary/40">
          {showPreview ? (
            // biome-ignore lint/nursery/noImgElement: preview of an arbitrary uploaded URL
            // biome-ignore lint/a11y/useAltText: decorative thumbnail
            <img
              src={value}
              alt=""
              className="size-full object-cover"
              onError={() => setBroken(true)}
              onLoad={() => setBroken(false)}
            />
          ) : (
            <ImageOff className="size-4 text-muted-foreground/50" />
          )}
        </div>
        <input
          value={value}
          onChange={(e) => {
            setBroken(false);
            onChange(e.target.value);
          }}
          placeholder={placeholder}
          className="h-11 w-full min-w-0 flex-1 basis-40 rounded-xl border border-input bg-secondary/40 px-3.5 text-sm outline-none transition-colors placeholder:text-muted-foreground/50 hover:border-border focus:border-primary focus:ring-2 focus:ring-primary/25"
        />
        {value && (
          <button
            type="button"
            aria-label="Clear image"
            onClick={() => {
              setBroken(false);
              onChange("");
            }}
            className="grid size-11 shrink-0 place-items-center rounded-xl border border-border text-muted-foreground transition hover:border-destructive/40 hover:text-destructive"
          >
            <X className="size-4" />
          </button>
        )}
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          disabled={busy}
          aria-busy={busy}
          className="inline-flex h-11 shrink-0 items-center gap-1.5 rounded-xl border border-input bg-background/40 px-3.5 text-sm font-medium transition-colors hover:bg-accent disabled:opacity-50"
        >
          {busy ? <Loader2 className="size-4 animate-spin" /> : <Upload className="size-4" />}
          {busy ? "Uploading…" : "Upload"}
        </button>
        <input
          ref={fileRef}
          type="file"
          accept={ACCEPT_ATTR}
          className="hidden"
          onChange={onPick}
        />
      </div>
      {/* Stating the constraints up front is cheaper than a rejected upload. */}
      <p className="text-[11px] text-muted-foreground/80">
        PNG, JPG, WEBP, AVIF or GIF up to {formatMb(MAX_UPLOAD_BYTES)}.
        {broken && looksLoadable(value) ? " That URL didn't load." : ""}
      </p>
    </div>
  );
}
