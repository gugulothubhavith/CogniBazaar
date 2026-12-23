"use client";

import { Check, Globe, Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { LANGUAGE_NAMES, LOCALE_COOKIE, LOCALES } from "@/lib/i18n";
import { cn } from "@/lib/utils";

/**
 * Language picker.
 *
 * The old version wrote a string into localStorage that two components read and
 * nothing re-rendered from — the switcher visibly did nothing. Choosing a
 * language now writes the cookie the server reads on the next request, saves it
 * to the account so it follows the user across devices, and refreshes so the
 * whole page comes back translated.
 */
export default function LanguagePage() {
  const t = useTranslations("language");
  const router = useRouter();
  const { isAuthed, ready } = useAuth();
  const [current, setCurrent] = useState<string>("en");
  const [saving, setSaving] = useState<string | null>(null);
  const [savedAt, setSavedAt] = useState(0);

  useEffect(() => {
    // The cookie is the authority for what is being rendered right now.
    const match = document.cookie.match(new RegExp(`(?:^|; )${LOCALE_COOKIE}=([^;]+)`));
    if (match) setCurrent(decodeURIComponent(match[1] as string));
  }, []);

  async function choose(locale: string) {
    if (locale === current) return;
    setSaving(locale);

    // One year, root path, Lax — read by the server on the very next request.
    document.cookie = `${LOCALE_COOKIE}=${locale}; path=/; max-age=${365 * 24 * 60 * 60}; samesite=lax`;
    setCurrent(locale);

    if (ready && isAuthed) {
      try {
        // Persisted to the account so the choice survives a new device or a
        // cleared browser, rather than living only in this browser.
        await apiFetch("/api/notifications/preferences", {
          method: "PATCH",
          body: JSON.stringify({ locale }),
        });
      } catch {
        // The cookie already applies; the account copy is best-effort.
      }
    }

    setSavedAt(Date.now());
    setSaving(null);
    // Re-renders every server component with the new messages. Without this the
    // page would keep its old strings until a manual reload — which is exactly
    // how the previous switcher looked broken.
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="inline-flex items-center gap-2 font-display text-3xl font-bold">
            <Globe className="size-7 text-primary" /> {t("title")}
          </h1>
          <p className="mt-1 text-muted-foreground">{t("subtitle")}</p>
        </div>
        {savedAt > 0 && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-3 py-1.5 text-sm font-medium text-emerald-500">
            <Check className="size-4" /> {t("current")}
          </span>
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {LOCALES.map((locale) => {
          const name = LANGUAGE_NAMES[locale];
          const active = current === locale;
          return (
            <button
              key={locale}
              type="button"
              onClick={() => choose(locale)}
              aria-pressed={active}
              className={cn(
                "flex items-center justify-between gap-3 rounded-2xl border p-4 text-left transition-colors",
                active
                  ? "border-primary bg-primary/10"
                  : "border-border bg-card/40 hover:border-primary/40",
              )}
            >
              <span className="min-w-0">
                {/* Language names stay in their own script — a Tamil speaker
                    looking for their language should see தமிழ், not "Tamil". */}
                <span className="block font-display text-lg font-semibold">{name?.native ?? locale}</span>
                <span className="block text-sm text-muted-foreground">{name?.english ?? locale}</span>
              </span>
              {saving === locale ? (
                <Loader2 className="size-5 animate-spin text-primary" />
              ) : active ? (
                <Check className="size-5 text-primary" />
              ) : null}
            </button>
          );
        })}
      </div>

      {/* Said plainly rather than discovered: a half-translated page with no
          explanation reads as a bug. */}
      <p className="rounded-xl border border-border bg-card/40 px-4 py-3 text-sm text-muted-foreground">
        {t("partial")}
      </p>

      {ready && !isAuthed && (
        <p className="text-sm text-muted-foreground">
          Sign in to save this to your account so it follows you across devices.
        </p>
      )}
    </div>
  );
}
