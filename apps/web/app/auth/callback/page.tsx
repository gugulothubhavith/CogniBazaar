"use client";

import { Button } from "@/components/ui/button";
import { type SessionUser, setSession } from "@/lib/api";
import { API } from "@/lib/api-base";
import { Loader2, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";

/**
 * Where a social provider drops the browser after signing someone in.
 *
 * The redirect carries a single-use code, never a token — see
 * `AuthService.oauthHandoff`. This page trades it for the real session over
 * POST, so nothing sensitive was ever in the address bar or in history.
 */
function CallbackHandler() {
  const router = useRouter();
  const sp = useSearchParams();
  const code = sp.get("code");
  const [error, setError] = useState<string | null>(null);
  // React 18 mounts effects twice in development; the code is single-use, so a
  // second exchange would fail and show an error on a perfectly good sign-in.
  const exchanged = useRef(false);

  useEffect(() => {
    if (!code) {
      setError("This sign-in link is incomplete. Please start again.");
      return;
    }
    if (exchanged.current) return;
    exchanged.current = true;

    fetch(`${API}/api/security/oauth/exchange`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code }),
    })
      .then(async (res) => {
        const body = (await res.json().catch(() => null)) as {
          user?: SessionUser;
          accessToken?: string;
          refreshToken?: string;
          message?: string;
        } | null;
        if (!res.ok || !body?.user || !body.accessToken) {
          setError(body?.message ?? "We couldn't complete that sign-in. Please try again.");
          return;
        }
        setSession(body.user, body.accessToken, body.refreshToken);
        router.replace(body.user.role === "seller" ? "/seller/dashboard" : "/");
      })
      .catch(() => setError("Couldn't reach the server. Check your connection and try again."));
  }, [code, router]);

  if (error) {
    return (
      <div className="rounded-3xl border border-border bg-card/40 p-8 text-center">
        <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-destructive/15 text-destructive">
          <TriangleAlert className="size-6" />
        </span>
        <h1 className="mt-4 font-display text-2xl font-bold">Sign-in didn't complete</h1>
        <p className="mt-2 text-sm text-muted-foreground">{error}</p>
        <Button asChild variant="aurora" className="mt-6 w-full">
          <Link href="/login">Back to sign in</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="rounded-3xl border border-border bg-card/40 p-8 text-center">
      <Loader2 className="mx-auto size-8 animate-spin text-primary" />
      <h1 className="mt-4 font-display text-xl font-bold">Signing you in…</h1>
      <p className="mt-2 text-sm text-muted-foreground">One moment while we finish up.</p>
    </div>
  );
}

export default function OAuthCallbackPage() {
  return (
    <div className="container flex min-h-[70vh] max-w-md flex-col justify-center py-12">
      <Suspense fallback={<div className="min-h-[40vh]" />}>
        <CallbackHandler />
      </Suspense>
    </div>
  );
}
