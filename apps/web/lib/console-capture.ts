"use client";

/**
 * A small ring buffer of recent client-side errors.
 *
 * A bug report that says "it broke" is nearly unactionable. The error the page
 * actually threw usually identifies the problem in seconds, but by the time
 * somebody opens the report form the console is out of reach — so errors are
 * captured as they happen and attached to whatever gets filed.
 *
 * Deliberately small and lossy: this is context for a report, not telemetry.
 * Nothing is transmitted unless a person chooses to send a report.
 */

export type CapturedError = {
  at: string;
  kind: "error" | "unhandledrejection" | "console";
  message: string;
  source?: string;
};

/** Enough to see what led up to the failure, few enough to stay a small payload. */
const MAX_ENTRIES = 20;

const buffer: CapturedError[] = [];
let installed = false;

function push(entry: CapturedError) {
  buffer.push(entry);
  if (buffer.length > MAX_ENTRIES) buffer.shift();
}

/** Trim a message so one enormous stack cannot dominate the buffer. */
function clip(value: unknown, max = 400): string {
  const text =
    value instanceof Error
      ? `${value.name}: ${value.message}`
      : typeof value === "string"
        ? value
        : (() => {
            try {
              return JSON.stringify(value);
            } catch {
              return String(value);
            }
          })();
  return text.length > max ? `${text.slice(0, max)}…` : text;
}

/**
 * Start capturing. Safe to call more than once.
 *
 * `console.error` is wrapped rather than replaced: the original is always
 * called, so devtools behaviour is unchanged and nothing is swallowed.
 */
export function installConsoleCapture() {
  if (installed || typeof window === "undefined") return;
  installed = true;

  window.addEventListener("error", (e) => {
    push({
      at: new Date().toISOString(),
      kind: "error",
      message: clip(e.message),
      source: e.filename ? `${e.filename}:${e.lineno}` : undefined,
    });
  });

  window.addEventListener("unhandledrejection", (e) => {
    push({ at: new Date().toISOString(), kind: "unhandledrejection", message: clip(e.reason) });
  });

  const original = console.error;
  console.error = (...args: unknown[]) => {
    push({ at: new Date().toISOString(), kind: "console", message: clip(args.map(clip).join(" ")) });
    original.apply(console, args as never);
  };
}

export function recentErrors(): CapturedError[] {
  return [...buffer];
}

/** Everything a triager would otherwise have to ask for. */
export function pageContext() {
  if (typeof window === "undefined") {
    return { url: "", userAgent: "", viewport: "", appVersion: "" };
  }
  return {
    url: window.location.href,
    userAgent: navigator.userAgent,
    viewport: `${window.innerWidth}×${window.innerHeight}`,
    // Injected at build time; falls back to "dev" so a local report is
    // recognisable as one rather than claiming a version it isn't.
    appVersion: process.env.NEXT_PUBLIC_APP_VERSION ?? "dev",
  };
}
