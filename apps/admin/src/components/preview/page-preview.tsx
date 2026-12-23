import { Button, Card, Select, Spinner } from "@/components/ui/primitives";
import { api } from "@/lib/api";
import { cn } from "@/lib/cn";
import { buildHighlightParam } from "@cognibazaar/ui";
import { useQuery } from "@tanstack/react-query";
import { ExternalLink, Monitor, Moon, RefreshCw, Smartphone, Sun, Tablet } from "lucide-react";
import { useEffect, useRef, useState } from "react";

/**
 * Live storefront preview.
 *
 * The admin's existing `diff-preview` shows *what changed* in a record. That
 * answers a different question from "will the home page still look right after
 * I publish this", which is the one an operator actually has before hitting
 * save. This renders the real storefront route in an iframe, at real
 * breakpoints, in both themes.
 *
 * It shows *published* state, not a draft: the storefront polls the same
 * endpoints the admin writes to, so a saved change appears within seconds.
 * Nothing here fabricates a preview of unsaved edits — showing a mock-up that
 * disagrees with what ships would be worse than showing nothing.
 */

const DEVICES = [
  { key: "mobile", label: "Mobile", width: 390, height: 780, icon: Smartphone },
  { key: "tablet", label: "Tablet", width: 820, height: 900, icon: Tablet },
  { key: "desktop", label: "Desktop", width: 1440, height: 900, icon: Monitor },
] as const;

type DeviceKey = (typeof DEVICES)[number]["key"];

export type PreviewRoute = { path: string; label: string };

export function PagePreview({
  routes,
  defaultPath,
  title = "Storefront preview",
  note,
  highlight,
}: {
  /** Storefront paths this admin page affects. */
  routes: PreviewRoute[];
  defaultPath?: string;
  title?: string;
  note?: string;
  /**
   * Records just changed, as `<type>:<id>` (e.g. `ad:clx123`). The storefront
   * outlines the matching elements so the operator can see where their edit
   * landed instead of scanning the page for it.
   */
  highlight?: readonly string[];
}) {
  const [path, setPath] = useState(defaultPath ?? routes[0]?.path ?? "/");
  const [device, setDevice] = useState<DeviceKey>("desktop");
  const [dark, setDark] = useState(false);
  /** Bumped to force the iframe to remount and refetch. */
  const [nonce, setNonce] = useState(0);
  const [loading, setLoading] = useState(true);
  const frameRef = useRef<HTMLIFrameElement>(null);

  const settingsQ = useQuery({ queryKey: ["public-settings"], queryFn: api.publicSettings });
  const base = settingsQ.data?.webUrl?.replace(/\/$/, "") ?? "";

  const spec = DEVICES.find((d) => d.key === device) ?? DEVICES[2];
  // `cb_theme` is read by the storefront on load; the query param lets the
  // preview open in a theme without touching the operator's own preference.
  // Only well-formed `<type>:<id>` tokens survive, and an empty list yields an
  // empty string so no dangling `&highlight=` is appended.
  const highlightParam = buildHighlightParam(highlight ?? []);
  const src = base
    ? `${base}${path}?preview=1&theme=${dark ? "dark" : "light"}&r=${nonce}` +
      (highlightParam ? `&highlight=${encodeURIComponent(highlightParam)}` : "")
    : "";

  useEffect(() => setLoading(true), [src]);

  if (!base) {
    return (
      <Card className="p-5">
        <p className="text-sm text-muted-foreground">
          {settingsQ.isLoading
            ? "Loading preview…"
            : "Storefront URL is not configured — set PUBLIC_WEB_URL in the root .env."}
        </p>
      </Card>
    );
  }

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-center gap-2 border-b border-border px-4 py-3">
        <p className="mr-auto font-display text-sm font-bold">{title}</p>

        <Select className="w-48" value={path} onChange={(e) => setPath(e.target.value)}>
          {routes.map((r) => (
            <option key={r.path} value={r.path}>
              {r.label}
            </option>
          ))}
        </Select>

        <div className="flex rounded-lg bg-secondary/60 p-0.5">
          {DEVICES.map((d) => (
            <button
              key={d.key}
              type="button"
              onClick={() => setDevice(d.key)}
              title={`${d.label} — ${d.width}px`}
              aria-label={d.label}
              aria-pressed={device === d.key}
              className={cn(
                "rounded-md px-2.5 py-1.5 transition-colors",
                device === d.key ? "bg-background shadow-sm" : "text-muted-foreground hover:text-foreground",
              )}
            >
              <d.icon className="size-4" />
            </button>
          ))}
        </div>

        <Button
          variant="ghost"
          onClick={() => setDark((v) => !v)}
          title={dark ? "Preview in light mode" : "Preview in dark mode"}
          aria-label="Toggle preview theme"
        >
          {dark ? <Moon className="size-4" /> : <Sun className="size-4" />}
        </Button>

        <Button variant="ghost" onClick={() => setNonce((n) => n + 1)} aria-label="Reload preview">
          <RefreshCw className="size-4" />
        </Button>

        <a
          href={`${base}${path}`}
          target="_blank"
          // noopener/noreferrer: the storefront is first-party, but a bare
          // target="_blank" hands the opened page a handle on the admin window.
          rel="noopener noreferrer"
          aria-label="Open in a new tab"
          title="Open in a new tab"
          className="inline-flex size-9 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
        >
          <ExternalLink className="size-4" />
        </a>
      </div>

      <div className="relative grid place-items-center overflow-auto bg-secondary/20 p-4">
        {loading && (
          <div className="absolute inset-0 z-10 grid place-items-center bg-background/60 backdrop-blur-sm">
            <Spinner className="size-6" />
          </div>
        )}
        <div
          className="overflow-hidden rounded-xl border border-border bg-background shadow-lg"
          // Scaled down so a 1440px desktop viewport fits the admin's column
          // without a horizontal scrollbar, while the page inside still lays
          // out at its true width — a squeezed iframe would show the tablet
          // layout and quietly mislead.
          style={{
            width: spec.width,
            height: spec.height,
            transform: `scale(${Math.min(1, 860 / spec.width)})`,
            transformOrigin: "top center",
            marginBottom: spec.height * (Math.min(1, 860 / spec.width) - 1),
          }}
        >
          <iframe
            ref={frameRef}
            key={src}
            src={src}
            title={`${title} — ${spec.label}`}
            width={spec.width}
            height={spec.height}
            onLoad={() => setLoading(false)}
            // The storefront is first-party, but the preview is still sandboxed:
            // it should never be able to navigate the admin away or open dialogs
            // over it. Scripts and same-origin are needed for the app to render.
            sandbox="allow-scripts allow-same-origin allow-forms"
            loading="lazy"
            className="block border-0"
          />
        </div>
      </div>

      <p className="border-t border-border px-4 py-2.5 text-xs text-muted-foreground">
        {note ?? "Shows what shoppers see right now. Save your changes, then reload to see them."}
      </p>
    </Card>
  );
}
