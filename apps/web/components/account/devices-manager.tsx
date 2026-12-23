"use client";

import { ApiError, apiFetch } from "@/lib/api";
import { cn } from "@/lib/utils";
import {
  Check,
  Laptop,
  Loader2,
  LogOut,
  Monitor,
  Pencil,
  ShieldAlert,
  Smartphone,
  Tablet,
  X,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

/**
 * Signed-in devices, with names, and the ability to sign any of them out.
 *
 * Shared by the shopper account area and the seller portal — the security
 * question ("where am I signed in, and can I end it?") is identical for both,
 * and two copies would drift.
 *
 * Removing a device revokes its session server-side; it is not a display-only
 * list. See SecurityController.removeDevice for why that distinction matters.
 */

export type SignedInDevice = {
  id: string;
  label: string;
  userAgent: string | null;
  ip: string | null;
  trusted: boolean;
  lastSeen: string;
  createdAt: string;
  /** Live refresh tokens. Zero means it is already signed out. */
  activeSessions: number;
  /** True for the browser making the request. */
  current: boolean;
};

/** Pick an icon from the user agent so the list is scannable at a glance. */
function deviceIcon(ua: string | null) {
  const s = ua ?? "";
  if (/iPad|Tablet/i.test(s)) return Tablet;
  if (/Mobi|Android|iPhone/i.test(s)) return Smartphone;
  if (/Macintosh|Mac OS X/i.test(s)) return Laptop;
  return Monitor;
}

function relativeTime(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.round(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  const days = Math.round(hours / 24);
  if (days < 30) return `${days} day${days === 1 ? "" : "s"} ago`;
  return new Date(iso).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function DevicesManager() {
  const [devices, setDevices] = useState<SignedInDevice[] | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [signingOutOthers, setSigningOutOthers] = useState(false);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [draftLabel, setDraftLabel] = useState("");

  const load = useCallback(async () => {
    try {
      setDevices(await apiFetch<SignedInDevice[]>("/api/security/devices"));
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Couldn't load your devices");
      setDevices([]);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const signOut = async (d: SignedInDevice) => {
    setBusyId(d.id);
    try {
      const res = await apiFetch<{ revokedSessions: number }>(`/api/security/devices/${d.id}`, {
        method: "DELETE",
      });
      toast.success(`Signed out of ${d.label}`, {
        description:
          res.revokedSessions > 0
            ? `${res.revokedSessions} session${res.revokedSessions === 1 ? "" : "s"} ended.`
            : "That device had no active session.",
      });
      await load();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Couldn't sign that device out");
    } finally {
      setBusyId(null);
    }
  };

  const signOutOthers = async () => {
    setSigningOutOthers(true);
    try {
      const res = await apiFetch<{ revokedSessions: number }>(
        "/api/security/devices/sign-out-others",
        { method: "POST" },
      );
      toast.success("Signed out everywhere else", {
        description: `${res.revokedSessions} session${res.revokedSessions === 1 ? "" : "s"} ended. You're still signed in here.`,
      });
      await load();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Couldn't sign the other devices out");
    } finally {
      setSigningOutOthers(false);
    }
  };

  const saveLabel = async (d: SignedInDevice) => {
    const label = draftLabel.trim();
    if (!label) {
      setRenaming(null);
      return;
    }
    try {
      await apiFetch(`/api/security/devices/${d.id}/label`, {
        method: "POST",
        body: { label },
      });
      setRenaming(null);
      await load();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Couldn't rename that device");
    }
  };

  if (devices === null) {
    return (
      <div className="grid min-h-[30vh] place-items-center">
        <Loader2 className="size-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const others = devices.filter((d) => !d.current && d.activeSessions > 0);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="font-display text-2xl font-bold sm:text-3xl">Devices &amp; sessions</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Everywhere you're signed in. Signing a device out ends its session immediately.
          </p>
        </div>
        {others.length > 0 && (
          <button
            type="button"
            onClick={signOutOthers}
            disabled={signingOutOthers}
            className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-xl border border-destructive/40 px-4 text-sm font-semibold text-destructive transition hover:bg-destructive/10 disabled:opacity-60"
          >
            {signingOutOthers ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <ShieldAlert className="size-4" />
            )}
            Sign out {others.length} other device{others.length === 1 ? "" : "s"}
          </button>
        )}
      </div>

      {devices.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
          No devices recorded yet. Sign in again and this device will appear here.
        </p>
      ) : (
        <ul className="space-y-3">
          {devices.map((d) => {
            const Icon = deviceIcon(d.userAgent);
            const isRenaming = renaming === d.id;
            return (
              <li
                key={d.id}
                className={cn(
                  "rounded-2xl border bg-card/40 p-4 transition-colors",
                  d.current ? "border-primary/40" : "border-border",
                )}
              >
                <div className="flex items-start gap-3">
                  <span
                    className={cn(
                      "grid size-10 shrink-0 place-items-center rounded-xl",
                      d.current ? "bg-primary/15 text-primary" : "bg-secondary text-muted-foreground",
                    )}
                  >
                    <Icon className="size-5" />
                  </span>

                  <div className="min-w-0 flex-1">
                    {isRenaming ? (
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          value={draftLabel}
                          onChange={(e) => setDraftLabel(e.target.value)}
                          maxLength={60}
                          // biome-ignore lint/a11y/noAutofocus: the field replaces
                          // the name the user just clicked to edit
                          autoFocus
                          onKeyDown={(e) => {
                            if (e.key === "Enter") void saveLabel(d);
                            if (e.key === "Escape") setRenaming(null);
                          }}
                          aria-label="Device name"
                          className="h-9 min-w-0 flex-1 basis-40 rounded-lg border border-input bg-secondary/40 px-3 text-sm outline-none focus:border-primary"
                        />
                        <button
                          type="button"
                          onClick={() => saveLabel(d)}
                          aria-label="Save name"
                          className="grid size-9 shrink-0 place-items-center rounded-lg border border-border text-success hover:bg-secondary"
                        >
                          <Check className="size-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setRenaming(null)}
                          aria-label="Cancel"
                          className="grid size-9 shrink-0 place-items-center rounded-lg border border-border text-muted-foreground hover:bg-secondary"
                        >
                          <X className="size-4" />
                        </button>
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate font-semibold">{d.label}</p>
                        {d.current && (
                          <span className="rounded-full bg-primary/15 px-2 py-0.5 text-[11px] font-semibold text-primary">
                            This device
                          </span>
                        )}
                        {d.activeSessions === 0 && (
                          <span className="rounded-full bg-secondary px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                            Signed out
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setRenaming(d.id);
                            setDraftLabel(d.label);
                          }}
                          aria-label={`Rename ${d.label}`}
                          className="text-muted-foreground transition hover:text-foreground"
                        >
                          <Pencil className="size-3.5" />
                        </button>
                      </div>
                    )}

                    <p className="mt-1 text-xs text-muted-foreground">
                      Last active {relativeTime(d.lastSeen)}
                      {d.ip ? ` · ${d.ip}` : ""}
                    </p>
                    {d.userAgent && (
                      <p className="mt-0.5 truncate text-[11px] text-muted-foreground/70">
                        {d.userAgent}
                      </p>
                    )}
                  </div>

                  {/* The current device is deliberately not sign-out-able here:
                      that is just "log out", and offering it in this list is how
                      people end the session they are trying to secure. */}
                  {!d.current && (
                    <button
                      type="button"
                      onClick={() => signOut(d)}
                      disabled={busyId === d.id}
                      className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-lg border border-border px-3 text-xs font-semibold transition hover:border-destructive/40 hover:text-destructive disabled:opacity-60"
                    >
                      {busyId === d.id ? (
                        <Loader2 className="size-3.5 animate-spin" />
                      ) : (
                        <LogOut className="size-3.5" />
                      )}
                      {d.activeSessions > 0 ? "Sign out" : "Remove"}
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <p className="text-xs text-muted-foreground">
        Don't recognise a device? Sign it out, then change your password — that ends every other
        session too.
      </p>
    </div>
  );
}
