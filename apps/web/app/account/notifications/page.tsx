"use client";

import { AlertCircle, Check, Loader2, Moon } from "lucide-react";
import { useEffect, useState } from "react";
import { Switch } from "@/components/ui/switch";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth";

/**
 * Notification preference centre.
 *
 * These switches used to write only to localStorage, which meant the server
 * never saw them: switching off deal emails changed nothing, and the setting
 * vanished on another device. They are stored per user now and enforced before
 * every send.
 */

type Preferences = {
  emailEnabled: boolean;
  smsEnabled: boolean;
  pushEnabled: boolean;
  whatsappEnabled: boolean;
  inAppEnabled: boolean;
  ordersTopic: boolean;
  priceAlerts: boolean;
  backInStock: boolean;
  dealsTopic: boolean;
  recommendations: boolean;
  quietHoursEnabled: boolean;
  quietStartMinute: number;
  quietEndMinute: number;
};

type Row = { key: keyof Preferences; label: string; desc: string };

const ACTIVITY: Row[] = [
  { key: "ordersTopic", label: "Order updates", desc: "Packed, shipped, out for delivery and delivered" },
  { key: "priceAlerts", label: "Price drops", desc: "When something on your wishlist gets cheaper" },
  { key: "backInStock", label: "Back in stock", desc: "When a saved out-of-stock item returns" },
];

const MARKETING: Row[] = [
  { key: "dealsTopic", label: "Deals and offers", desc: "Curated sales and personalised coupons" },
  { key: "recommendations", label: "Recommendations", desc: "Picks based on what you browse" },
];

/** `1320` → `"22:00"` for the time inputs. */
const toTime = (minute: number) =>
  `${String(Math.floor(minute / 60)).padStart(2, "0")}:${String(minute % 60).padStart(2, "0")}`;

const fromTime = (value: string) => {
  const [h, m] = value.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
};

export default function NotificationsPage() {
  const { user, isAuthed, ready } = useAuth();
  const [prefs, setPrefs] = useState<Preferences | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [savedAt, setSavedAt] = useState(0);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!ready || !isAuthed) return;
    apiFetch<Preferences>("/api/notifications/preferences")
      .then(setPrefs)
      .catch((e) => setError(e instanceof Error ? e.message : "Could not load your preferences"));
  }, [ready, isAuthed]);

  async function patch(change: Partial<Preferences>) {
    // Applied locally first so the switch responds immediately, then reconciled
    // with whatever the server actually stored.
    setPrefs((p) => (p ? { ...p, ...change } : p));
    setSaving(true);
    try {
      const saved = await apiFetch<Preferences>("/api/notifications/preferences", {
        method: "PATCH",
        body: JSON.stringify(change),
      });
      setPrefs(saved);
      setSavedAt(Date.now());
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "That change didn't save");
      // Re-read rather than guess, so the UI never claims a state the server
      // does not hold.
      apiFetch<Preferences>("/api/notifications/preferences").then(setPrefs).catch(() => {});
    } finally {
      setSaving(false);
    }
  }

  if (!ready) {
    return (
      <div className="flex items-center gap-2 text-muted-foreground">
        <Loader2 className="size-4 animate-spin" /> Loading…
      </div>
    );
  }

  if (!isAuthed) {
    return (
      <div className="rounded-2xl border border-dashed border-border bg-card/30 p-8 text-center">
        <p className="text-muted-foreground">Sign in to manage your notification preferences.</p>
      </div>
    );
  }

  const channels: Row[] = [
    { key: "emailEnabled", label: "Email", desc: user?.email ?? "Your account email" },
    {
      key: "smsEnabled",
      label: "SMS",
      // The old page printed a made-up number here regardless of the account.
      desc: user?.phone ? user.phone : "Add a phone number in your profile first",
    },
    { key: "pushEnabled", label: "Push", desc: "Browser and app notifications" },
    { key: "whatsappEnabled", label: "WhatsApp", desc: "Order updates on WhatsApp" },
    { key: "inAppEnabled", label: "In-app", desc: "The bell in the header" },
  ];

  const section = (title: string, rows: Row[], note?: string) => (
    <div className="rounded-2xl border border-border bg-card/40 p-5">
      <h2 className="font-display text-lg font-bold">{title}</h2>
      {note && <p className="mt-0.5 text-sm text-muted-foreground">{note}</p>}
      <div className="mt-2 divide-y divide-border">
        {rows.map((r) => (
          <div key={String(r.key)} className="flex items-center justify-between gap-4 py-3.5">
            <div className="min-w-0">
              <p className="font-medium">{r.label}</p>
              <p className="text-sm text-muted-foreground">{r.desc}</p>
            </div>
            <Switch
              checked={Boolean(prefs?.[r.key])}
              onChange={(v) => patch({ [r.key]: v } as Partial<Preferences>)}
              label={r.label}
            />
          </div>
        ))}
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold">Notification settings</h1>
          <p className="mt-1 text-muted-foreground">
            Choose what reaches you and where. Changes save automatically to your account, so they
            follow you across devices.
          </p>
        </div>
        {saving ? (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-secondary px-3 py-1.5 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" /> Saving
          </span>
        ) : savedAt > 0 ? (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-3 py-1.5 text-sm font-medium text-emerald-500">
            <Check className="size-4" /> Saved
          </span>
        ) : null}
      </div>

      {error && (
        <p className="flex items-center gap-2 rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          <AlertCircle className="size-4 shrink-0" /> {error}
        </p>
      )}

      {!prefs ? (
        <div className="flex items-center gap-2 rounded-2xl border border-border bg-card/40 p-5 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" /> Loading your preferences…
        </div>
      ) : (
        <>
          {section("Activity", ACTIVITY)}
          {section("Marketing", MARKETING)}
          {section("Channels", channels)}

          <div className="rounded-2xl border border-border bg-card/40 p-5">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h2 className="inline-flex items-center gap-2 font-display text-lg font-bold">
                  <Moon className="size-5 text-primary" /> Quiet hours
                </h2>
                <p className="mt-0.5 text-sm text-muted-foreground">
                  Hold back promotional messages overnight.
                </p>
              </div>
              <Switch
                checked={prefs.quietHoursEnabled}
                onChange={(v) => patch({ quietHoursEnabled: v })}
                label="Quiet hours"
              />
            </div>

            {prefs.quietHoursEnabled && (
              <div className="mt-4 flex flex-wrap items-end gap-4 border-t border-border pt-4">
                <label className="text-sm">
                  <span className="mb-1 block text-muted-foreground">From</span>
                  <input
                    type="time"
                    value={toTime(prefs.quietStartMinute)}
                    onChange={(e) => patch({ quietStartMinute: fromTime(e.target.value) })}
                    className="rounded-lg border border-border bg-background px-3 py-2"
                  />
                </label>
                <label className="text-sm">
                  <span className="mb-1 block text-muted-foreground">Until</span>
                  <input
                    type="time"
                    value={toTime(prefs.quietEndMinute)}
                    onChange={(e) => patch({ quietEndMinute: fromTime(e.target.value) })}
                    className="rounded-lg border border-border bg-background px-3 py-2"
                  />
                </label>
                {/* Stated plainly so nobody expects quiet hours to hide a
                    security alert or an order update. */}
                <p className="text-sm text-muted-foreground">
                  Order updates and security alerts always come through.
                </p>
              </div>
            )}
          </div>

          <p className="text-sm text-muted-foreground">
            Sign-in codes and security alerts ignore these settings — they are how you get back into
            your account if something goes wrong.
          </p>
        </>
      )}
    </div>
  );
}
