"use client";

import { Check, Copy, Share2, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { canonicalShareUrl, nativeSharePayload, shareTargets } from "@/lib/share";
import { cn } from "@/lib/utils";

/**
 * Share a product.
 *
 * Prefers the native share sheet (`navigator.share`), because on a phone that is
 * the surface people already know and it reaches every app they have installed —
 * no hand-built list can match it. The in-page menu is the desktop path and the
 * fallback for browsers without it.
 */
export function ShareButton({
  title,
  price,
  className,
  variant = "ghost",
}: {
  title: string;
  /** Formatted for display, e.g. "₹1,14,900". Optional. */
  price?: string;
  className?: string;
  variant?: "ghost" | "outline";
}) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [url, setUrl] = useState("");
  const menuRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  // Read on the client only: the server has no location, and the URL is what is
  // being shared.
  useEffect(() => {
    setUrl(canonicalShareUrl(window.location.href));
  }, []);

  // Close on outside click and on Escape, and return focus to the trigger —
  // a menu you can only dismiss by clicking its own button is a keyboard trap.
  useEffect(() => {
    if (!open) return;
    function onPointerDown(event: MouseEvent) {
      if (
        !menuRef.current?.contains(event.target as Node) &&
        !buttonRef.current?.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    }
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  async function copyLink() {
    try {
      // The Clipboard API needs a secure context. Testing from a phone on the
      // LAN is plain http (see lib/api-base.ts), where `navigator.clipboard` is
      // undefined — so fall back rather than throwing on the exact setup the
      // repo documents for mobile testing.
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
      } else {
        legacyCopy(url);
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Denied clipboard permission. The link is visible in the menu, so the
      // user can still select it by hand; silently failing is better than an
      // alert they cannot act on.
    }
  }

  async function share() {
    const payload = nativeSharePayload({ url, title, price });
    if (typeof navigator.share === "function") {
      try {
        await navigator.share(payload);
        return;
      } catch (error) {
        // AbortError means they dismissed the sheet — that is a decision, not a
        // failure, so do not fall back to the menu and reopen something they
        // just closed.
        if (error instanceof DOMException && error.name === "AbortError") return;
      }
    }
    setOpen((v) => !v);
  }

  const targets = url ? shareTargets({ url, title, price }) : [];

  return (
    <div className="relative">
      <Button
        ref={buttonRef}
        type="button"
        variant={variant}
        size="icon"
        aria-label={`Share ${title}`}
        aria-expanded={open}
        aria-haspopup="menu"
        className={className}
        onClick={share}
      >
        <Share2 />
      </Button>

      {open && (
        <div
          ref={menuRef}
          role="menu"
          aria-label="Share options"
          className="absolute right-0 z-50 mt-2 w-64 overflow-hidden rounded-2xl border border-border bg-card shadow-2xl"
        >
          <div className="flex items-center justify-between border-b border-border px-3 py-2">
            <span className="text-sm font-semibold">Share</span>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                buttonRef.current?.focus();
              }}
              aria-label="Close share menu"
              className="rounded-md p-1 text-muted-foreground hover:bg-secondary hover:text-foreground"
            >
              <X className="size-4" />
            </button>
          </div>

          <button
            type="button"
            role="menuitem"
            onClick={copyLink}
            className="flex w-full items-center gap-2 px-3 py-2.5 text-left text-sm transition-colors hover:bg-secondary"
          >
            {copied ? (
              <Check className="size-4 text-emerald-500" />
            ) : (
              <Copy className="size-4 text-muted-foreground" />
            )}
            {copied ? "Link copied" : "Copy link"}
          </button>

          {targets.map((target) => (
            <a
              key={target.key}
              role="menuitem"
              href={target.href}
              target="_blank"
              // noopener: without it the opened page can reach back through
              // window.opener and navigate this tab somewhere else.
              rel="noopener noreferrer"
              onClick={() => setOpen(false)}
              className="flex w-full items-center gap-2 px-3 py-2.5 text-sm transition-colors hover:bg-secondary"
            >
              <span className="size-4" aria-hidden="true" />
              {target.label}
            </a>
          ))}

          {/* Shown so the link can be selected by hand when the clipboard is
              unavailable — which is the normal case over plain http. */}
          <p className={cn("truncate border-t border-border px-3 py-2 text-xs text-muted-foreground")}>
            {url}
          </p>
        </div>
      )}
    </div>
  );
}

/** Pre-Clipboard-API copy, for insecure origins where `navigator.clipboard` is undefined. */
function legacyCopy(text: string) {
  const area = document.createElement("textarea");
  area.value = text;
  // Kept out of view and non-focusable-looking, but it must be in the document
  // and selectable for execCommand to see it.
  area.setAttribute("readonly", "");
  area.style.cssText = "position:fixed;top:-9999px;opacity:0";
  document.body.appendChild(area);
  area.select();
  document.execCommand("copy");
  area.remove();
}
