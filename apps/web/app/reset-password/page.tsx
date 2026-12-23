"use client";

import { PasswordField } from "@/components/auth/password-field";
import { Button } from "@/components/ui/button";
import { API } from "@/lib/api-base";
import { CheckCircle2, KeyRound, Loader2 } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { type FormEvent, Suspense, useState } from "react";

/**
 * Complete a password reset using the emailed single-use token.
 *
 * The email and token arrive as query parameters from the link. Both are
 * re-verified server-side — the page treats them purely as opaque values to
 * forward, and never decides anything about validity itself.
 */
function ResetPasswordForm() {
  const router = useRouter();
  const sp = useSearchParams();
  const email = sp.get("email") ?? "";
  const token = sp.get("token") ?? "";

  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [strong, setStrong] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const mismatch = confirm.length > 0 && confirm !== password;

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (mismatch || !password) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`${API}/api/auth/reset-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, token, newPassword: password }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { message?: string | string[] } | null;
        const msg = Array.isArray(body?.message) ? body?.message.join(" ") : body?.message;
        setError(msg ?? "This reset link is invalid or has expired.");
        return;
      }
      setDone(true);
      // The reset revoked every session, so the user must sign in again.
      setTimeout(() => router.push("/login"), 2500);
    } catch {
      setError("Couldn't reach the server. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  if (!email || !token) {
    return (
      <div className="rounded-3xl border border-border bg-card/40 p-8 text-center">
        <h1 className="font-display text-2xl font-bold">This link is incomplete</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Open the reset link directly from your email, or request a new one.
        </p>
        <Button asChild variant="aurora" className="mt-6 w-full">
          <Link href="/forgot-password">Request a new link</Link>
        </Button>
      </div>
    );
  }

  if (done) {
    return (
      <div className="rounded-3xl border border-border bg-card/40 p-8 text-center">
        <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-success/15 text-success">
          <CheckCircle2 className="size-6" />
        </span>
        <h1 className="mt-4 font-display text-2xl font-bold">Password updated</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          You've been signed out everywhere for safety. Taking you to sign in…
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="rounded-3xl border border-border bg-card/40 p-8">
      <span className="grid size-12 place-items-center rounded-2xl bg-primary/15 text-primary">
        <KeyRound className="size-6" />
      </span>
      <h1 className="mt-4 font-display text-2xl font-bold">Choose a new password</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Setting a new password for <span className="font-medium text-foreground">{email}</span>.
      </p>

      <div className="mt-6 space-y-4">
        <PasswordField
          value={password}
          onChange={setPassword}
          label="New password"
          email={email}
          onValidityChange={setStrong}
        />
        <div className="space-y-1.5">
          <label htmlFor="confirm" className="text-sm font-medium">
            Confirm new password
          </label>
          <input
            id="confirm"
            type="password"
            autoComplete="new-password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            className="h-11 w-full rounded-xl border border-input bg-secondary/40 px-3.5 text-sm outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-primary/25"
          />
          {mismatch ? <p className="text-xs text-destructive">Passwords don't match.</p> : null}
        </div>
      </div>

      {error ? <p className="mt-4 text-sm text-destructive">{error}</p> : null}

      <Button
        type="submit"
        variant="aurora"
        disabled={busy || mismatch || !strong}
        className="mt-6 w-full"
      >
        {busy ? <Loader2 className="size-4 animate-spin" /> : null}
        Update password
      </Button>
      <p className="mt-3 text-center text-xs text-muted-foreground">
        This link can be used once and expires 15 minutes after it was sent.
      </p>
    </form>
  );
}

export default function ResetPasswordPage() {
  return (
    <div className="container flex min-h-[70vh] max-w-md flex-col justify-center py-12">
      <Suspense fallback={<div className="min-h-[40vh]" />}>
        <ResetPasswordForm />
      </Suspense>
    </div>
  );
}
