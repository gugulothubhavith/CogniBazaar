"use client";

import { API } from "@/lib/api-base";
import { cn } from "@/lib/utils";
import { Loader2 } from "lucide-react";
import { type ReactElement, useEffect, useState } from "react";
import { toast } from "sonner";

/**
 * Sign in with Google, Apple or Microsoft.
 *
 * Which buttons appear is decided by the server: each provider reports itself
 * enabled only when its credentials are present, because a button that opens a
 * provider we cannot talk to is worse than no button at all.
 *
 * In development the unconfigured ones are still listed, disabled, with the
 * environment variables they need. Silently hiding them is how you end up
 * wondering where social sign-in went — the buttons and the setup they require
 * should be visible together.
 */

type Providers = { google: boolean; apple: boolean; microsoft: boolean };
type ProviderId = keyof Providers;

const PROVIDERS: {
  id: ProviderId;
  label: string;
  envVars: string;
  /** Brand marks are inline SVG: no extra request, and they theme correctly. */
  Icon: () => ReactElement;
}[] = [
  {
    id: "google",
    label: "Google",
    envVars: "GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET",
    Icon: () => (
      <svg viewBox="0 0 24 24" className="size-4" aria-hidden focusable="false">
        <title>Google</title>
        <path
          fill="#4285F4"
          d="M23.06 12.25c0-.82-.07-1.6-.21-2.36H12v4.47h6.2a5.3 5.3 0 0 1-2.3 3.48v2.9h3.72c2.18-2 3.44-4.96 3.44-8.49Z"
        />
        <path
          fill="#34A853"
          d="M12 23.5c3.11 0 5.72-1.03 7.62-2.79l-3.72-2.89c-1.03.69-2.35 1.1-3.9 1.1-3 0-5.54-2.03-6.45-4.75H1.7v2.98A11.5 11.5 0 0 0 12 23.5Z"
        />
        <path
          fill="#FBBC05"
          d="M5.55 14.17a6.9 6.9 0 0 1 0-4.34V6.85H1.7a11.5 11.5 0 0 0 0 10.3l3.85-2.98Z"
        />
        <path
          fill="#EA4335"
          d="M12 4.75c1.69 0 3.21.58 4.4 1.72l3.3-3.3C17.72 1.28 15.11.25 12 .25A11.5 11.5 0 0 0 1.7 6.85l3.85 2.98C6.46 7.11 9 4.75 12 4.75Z"
        />
      </svg>
    ),
  },
  {
    id: "apple",
    label: "Apple",
    envVars: "APPLE_CLIENT_ID / TEAM_ID / KEY_ID / PRIVATE_KEY",
    Icon: () => (
      <svg viewBox="0 0 24 24" className="size-4 fill-current" aria-hidden focusable="false">
        <title>Apple</title>
        <path d="M17.05 12.53c-.03-2.8 2.29-4.15 2.39-4.21-1.3-1.9-3.33-2.17-4.05-2.19-1.72-.18-3.36 1.01-4.24 1.01-.87 0-2.22-.99-3.65-.96-1.88.03-3.61 1.09-4.58 2.77-1.95 3.39-.5 8.4 1.4 11.15.93 1.35 2.04 2.86 3.5 2.8 1.4-.06 1.93-.9 3.63-.9 1.69 0 2.17.9 3.65.87 1.51-.02 2.46-1.37 3.38-2.72 1.07-1.56 1.51-3.07 1.53-3.15-.03-.01-2.94-1.13-2.96-4.47ZM14.28 4.2c.77-.93 1.29-2.22 1.15-3.51-1.11.05-2.45.74-3.24 1.67-.71.83-1.33 2.15-1.16 3.41 1.24.1 2.5-.63 3.25-1.57Z" />
      </svg>
    ),
  },
  {
    id: "microsoft",
    label: "Microsoft",
    envVars: "MICROSOFT_CLIENT_ID / MICROSOFT_CLIENT_SECRET",
    Icon: () => (
      <svg viewBox="0 0 24 24" className="size-4" aria-hidden focusable="false">
        <title>Microsoft</title>
        <path fill="#F25022" d="M2 2h9.5v9.5H2z" />
        <path fill="#7FBA00" d="M12.5 2H22v9.5h-9.5z" />
        <path fill="#00A4EF" d="M2 12.5h9.5V22H2z" />
        <path fill="#FFB900" d="M12.5 12.5H22V22h-9.5z" />
      </svg>
    ),
  },
];

export function SocialSignIn({ className }: { className?: string }) {
  const [providers, setProviders] = useState<Providers | null>(null);
  const [busy, setBusy] = useState<ProviderId | null>(null);
  const showUnconfigured = process.env.NODE_ENV !== "production";

  useEffect(() => {
    let cancelled = false;
    fetch(`${API}/api/security/oauth/providers`)
      .then((r) => (r.ok ? r.json() : null))
      .then((p: Providers | null) => !cancelled && setProviders(p))
      .catch(() => {
        // The API is unreachable — leave the section out entirely rather than
        // offering buttons that cannot work.
        if (!cancelled) setProviders({ google: false, apple: false, microsoft: false });
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function start(id: ProviderId) {
    setBusy(id);
    try {
      const res = await fetch(`${API}/api/security/oauth/${id}`);
      const data = (await res.json()) as { enabled?: boolean; url?: string };
      if (!data.enabled || !data.url) {
        toast.error("That sign-in method isn't available right now.");
        return;
      }
      // Full navigation, not fetch: the provider must see a real browser.
      window.location.href = data.url;
    } catch {
      toast.error("Couldn't start sign-in. Check your connection and try again.");
      setBusy(null);
    }
  }

  if (!providers) return null;

  const visible = PROVIDERS.filter((p) => providers[p.id] || showUnconfigured);
  if (visible.length === 0) return null;

  const anyEnabled = visible.some((p) => providers[p.id]);

  return (
    <div className={className}>
      <div className="flex items-center gap-3">
        <span className="h-px flex-1 bg-border" />
        <span className="text-xs text-muted-foreground">
          {anyEnabled ? "or continue with" : "social sign-in"}
        </span>
        <span className="h-px flex-1 bg-border" />
      </div>

      {/* Three across at every width, including mobile. Stacked, these three
          buttons pushed the email form and the "create an account" link below
          the fold on a phone. The row has to survive a 320px screen, so the gap
          and horizontal padding tighten and the label steps down to text-xs
          before it has room to grow — see the label's `truncate` and the icon's
          `shrink-0`, which together guarantee the row never overflows. */}
      <div className="mt-4 grid grid-cols-3 gap-1.5 sm:gap-2">
        {visible.map(({ id, label, envVars, Icon }) => {
          const enabled = providers[id];
          return (
            <button
              key={id}
              type="button"
              disabled={!enabled || busy !== null}
              onClick={() => start(id)}
              // The disabled reason lives in the tooltip rather than a banner:
              // it is developer information, and only a developer will be
              // hovering a greyed-out button wondering why.
              title={enabled ? `Continue with ${label}` : `Set ${envVars} in .env to enable`}
              // Explicit, because the visible word is dropped on the narrowest
              // screens — the button must still announce which provider it is.
              aria-label={`Continue with ${label}`}
              className={cn(
                "inline-flex h-11 min-w-0 items-center justify-center gap-1.5 rounded-xl border px-2 text-xs font-medium transition sm:gap-2 sm:px-3 sm:text-sm",
                // The mark must keep its size when the row gets tight; only the
                // word is allowed to give way.
                "[&>svg]:shrink-0",
                enabled
                  ? "border-input bg-secondary/40 hover:border-primary/40 hover:bg-secondary focus-visible:border-primary/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30"
                  : "cursor-not-allowed border-dashed border-border text-muted-foreground opacity-70",
              )}
            >
              {busy === id ? <Loader2 className="size-4 animate-spin" /> : <Icon />}
              {/* Below 360px three labelled buttons cannot share a line without
                  "Microsoft" ellipsising to "Micro…", which reads worse than no
                  word at all — the three marks are distinctive on their own, and
                  aria-label/title still name them. From 360px up the word fits
                  with room to spare. */}
              <span className="truncate max-[359px]:hidden">{label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
