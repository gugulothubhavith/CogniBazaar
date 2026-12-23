"use client";

import { Box, Loader2, X } from "lucide-react";
import { createElement, useEffect, useRef, useState } from "react";

// Stable, CORS-enabled, AR-ready demo models from modelviewer.dev. Every product
// maps to one of these (with a guaranteed fallback) so the 3D/AR viewer always
// loads. GLB drives 3D + Android Scene Viewer AR; USDZ drives iOS Quick Look AR.
const BASE = "https://modelviewer.dev/shared-assets/models";
const FALLBACK = { glb: `${BASE}/Astronaut.glb`, usdz: `${BASE}/Astronaut.usdz` };

const MODELS: Record<string, { glb: string; usdz?: string }> = {
  electronics: { glb: `${BASE}/RobotExpressive.glb` },
  gaming: { glb: `${BASE}/RobotExpressive.glb` },
  mobiles: { glb: `${BASE}/RobotExpressive.glb` },
  furniture: { glb: `${BASE}/Chair.glb` },
  home: { glb: `${BASE}/Chair.glb` },
  "home-kitchen": { glb: `${BASE}/Chair.glb` },
  fashion: { glb: FALLBACK.glb, usdz: FALLBACK.usdz },
  toys: { glb: `${BASE}/Horse.glb` },
  sports: { glb: `${BASE}/Horse.glb` },
};

const SCRIPT_SRC = "https://ajax.googleapis.com/ajax/libs/model-viewer/3.5.0/model-viewer.min.js";

/** How long to wait for the CDN before declaring the viewer unavailable. */
const SCRIPT_TIMEOUT_MS = 12_000;

let scriptPromise: Promise<boolean> | null = null;

/**
 * Load model-viewer once, and resolve whether it actually became usable.
 *
 * The previous version appended the script and assumed success. When the script
 * did not run — a blocked CSP, an offline CDN, a corporate proxy — the
 * `<model-viewer>` tag stayed an unupgraded unknown element. It is still in the
 * DOM, so polling for it "succeeded", but an unupgraded element never emits
 * `load` or `error`, so the UI sat on a spinner and then quietly flipped itself
 * to "ready" over an empty box.
 *
 * `customElements.whenDefined` is the honest signal: it resolves only once the
 * element is registered, i.e. the script really executed. Paired with the
 * script's own `error` event and a timeout, every failure path now ends in a
 * definite false rather than an indefinite wait.
 */
function loadModelViewer(): Promise<boolean> {
  if (typeof document === "undefined" || typeof customElements === "undefined") {
    return Promise.resolve(false);
  }
  if (scriptPromise) return scriptPromise;

  scriptPromise = new Promise<boolean>((resolve) => {
    let settled = false;
    const done = (ok: boolean) => {
      if (settled) return;
      settled = true;
      // A failed load must not be cached as permanent: reopening the viewer
      // after the network comes back should retry rather than stay broken.
      if (!ok) scriptPromise = null;
      resolve(ok);
    };

    customElements.whenDefined("model-viewer").then(() => done(true));

    let script = document.querySelector<HTMLScriptElement>("script[data-model-viewer]");
    if (!script) {
      script = document.createElement("script");
      script.type = "module";
      script.src = SCRIPT_SRC;
      script.setAttribute("data-model-viewer", "true");
      script.addEventListener("error", () => done(false));
      document.head.appendChild(script);
    } else {
      script.addEventListener("error", () => done(false));
    }

    window.setTimeout(() => done(false), SCRIPT_TIMEOUT_MS);
  });

  return scriptPromise;
}

/** "View in your space" — reliable 3D + AR product preview (model-viewer:
 *  WebXR / Scene Viewer on Android, Quick Look on iOS). */
export function ARViewer({ title, categorySlug }: { title: string; categorySlug?: string }) {
  const [open, setOpen] = useState(false);
  const [ready, setReady] = useState(false);
  const [errored, setErrored] = useState(false);
  const hostRef = useRef<HTMLDivElement>(null);

  const model = MODELS[categorySlug ?? ""] ?? FALLBACK;
  const usdz = model.usdz ?? FALLBACK.usdz;

  // Start fetching as soon as the button mounts so the element is usually
  // registered by the time the modal opens.
  useEffect(() => {
    void loadModelViewer();
  }, []);

  useEffect(() => {
    if (!open) return;
    setReady(false);
    setErrored(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);

    // `cancelled` guards the async resolution: closing and reopening quickly
    // would otherwise let a stale load settle state for a modal that is gone.
    let cancelled = false;
    let mv: Element | null = null;
    const onLoad = () => setReady(true);
    const onError = () => setErrored(true);

    loadModelViewer().then((ok) => {
      if (cancelled) return;
      if (!ok) {
        // The script never ran, so no <model-viewer> event will ever arrive.
        // Say so instead of leaving a spinner spinning.
        setErrored(true);
        return;
      }
      // The element is registered, so the one inside hostRef has upgraded and
      // its events are real. No polling needed.
      mv = hostRef.current?.querySelector("model-viewer") ?? null;
      if (!mv) {
        setErrored(true);
        return;
      }
      mv.addEventListener("load", onLoad);
      mv.addEventListener("error", onError);
    });

    return () => {
      cancelled = true;
      document.removeEventListener("keydown", onKey);
      mv?.removeEventListener("load", onLoad);
      mv?.removeEventListener("error", onError);
    };
  }, [open]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-border bg-card/40 py-2.5 text-sm font-semibold transition hover:border-primary/40"
      >
        <Box className="size-4" /> View in your space (3D / AR)
      </button>

      {open && (
        <div
          className="fixed inset-0 z-[90] grid place-items-center bg-black/60 p-4 backdrop-blur-sm"
          onClick={() => setOpen(false)}
          onKeyDown={() => {}}
          role="presentation"
        >
          <div
            className="w-full max-w-lg overflow-hidden rounded-2xl border border-border bg-background shadow-2xl"
            onClick={(e) => e.stopPropagation()}
            onKeyDown={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label={`3D preview of ${title}`}
          >
            <div className="flex items-center justify-between border-b border-border px-4 py-3">
              <p className="truncate font-display font-bold">{title}</p>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close"
                className="text-muted-foreground hover:text-foreground"
              >
                <X className="size-5" />
              </button>
            </div>

            <div ref={hostRef} className="relative h-[420px] bg-secondary/30">
              {!ready && !errored && (
                <div className="absolute inset-0 z-10 grid place-items-center gap-2 text-muted-foreground">
                  <Loader2 className="size-7 animate-spin text-primary" />
                  <p className="text-sm">Loading 3D model…</p>
                </div>
              )}
              {errored ? (
                <div className="absolute inset-0 grid place-items-center p-6 text-center text-sm text-muted-foreground">
                  Couldn't load the 3D model. Check your connection and try again.
                </div>
              ) : (
                createElement(
                  "model-viewer",
                  {
                    src: model.glb,
                    "ios-src": usdz,
                    alt: `3D model of ${title}`,
                    ar: true,
                    "ar-modes": "webxr scene-viewer quick-look",
                    "ar-scale": "auto",
                    "camera-controls": true,
                    "touch-action": "pan-y",
                    "auto-rotate": true,
                    "shadow-intensity": "1",
                    exposure: "1",
                    "environment-image": "neutral",
                    loading: "eager",
                    reveal: "auto",
                    style: { width: "100%", height: "100%", backgroundColor: "transparent" },
                  },
                  createElement(
                    "button",
                    {
                      slot: "ar-button",
                      className:
                        "absolute bottom-3 left-1/2 -translate-x-1/2 inline-flex items-center gap-1.5 rounded-full bg-aurora px-4 py-2 text-sm font-semibold text-white shadow-glow",
                    },
                    "👋 View in your room (AR)",
                  ),
                )
              )}
            </div>

            <p className="border-t border-border px-4 py-2.5 text-center text-xs text-muted-foreground">
              Drag to rotate · pinch to zoom · tap the AR button to place it in your room.
            </p>
          </div>
        </div>
      )}
    </>
  );
}
