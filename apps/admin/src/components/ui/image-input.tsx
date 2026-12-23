import { Button, Input } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { ApiError, api } from "@/lib/api";
import { ImageIcon, Loader2, Upload, X } from "lucide-react";
import { type ChangeEvent, useRef, useState } from "react";

/**
 * Image/asset field with BOTH a URL input and a file-upload button. Uploading
 * POSTs to /api/uploads and fills the value with the returned absolute URL.
 * Drop-in for any "image link" field across the admin.
 */
export function ImageInput({
  value,
  onChange,
  placeholder = "https://… or upload a file",
  accept = "image/*",
}: {
  value?: string | null;
  onChange: (url: string) => void;
  placeholder?: string;
  accept?: string;
}) {
  const toast = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const url = value ?? "";

  const pick = () => fileRef.current?.click();

  const onFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ""; // allow re-selecting the same file
    if (!file) return;
    setBusy(true);
    try {
      const res = await api.upload(file);
      onChange(res.url);
      toast.success("File uploaded.");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Upload failed.");
    } finally {
      setBusy(false);
    }
  };

  const isImg = /^https?:\/\//.test(url) && !/\.(mp4|webm)$/i.test(url);

  return (
    <div className="space-y-2">
      <div className="flex gap-2">
        <Input
          value={url}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="flex-1"
        />
        <Button type="button" variant="outline" onClick={pick} loading={busy} className="shrink-0">
          {!busy && <Upload />} Upload
        </Button>
        <input ref={fileRef} type="file" accept={accept} onChange={onFile} className="hidden" />
      </div>
      {url && (
        <div className="flex items-center gap-3 rounded-xl border border-border bg-background/40 p-2">
          <div className="grid size-14 shrink-0 place-items-center overflow-hidden rounded-lg bg-secondary">
            {busy ? (
              <Loader2 className="size-5 animate-spin text-muted-foreground" />
            ) : isImg ? (
              // biome-ignore lint/a11y/useAltText: decorative preview thumbnail
              <img src={url} alt="" className="size-full object-cover" />
            ) : (
              <ImageIcon className="size-5 text-muted-foreground" />
            )}
          </div>
          <span className="min-w-0 flex-1 truncate font-mono text-xs text-muted-foreground">{url}</span>
          <Button type="button" variant="ghost" size="icon" onClick={() => onChange("")} aria-label="Clear">
            <X />
          </Button>
        </div>
      )}
    </div>
  );
}
