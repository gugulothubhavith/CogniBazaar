"use client";

import { Button } from "@/components/ui/button";
import { API } from "@/lib/api-base";
import { ArrowLeft, Loader2, MailCheck, Send } from "lucide-react";
import Link from "next/link";
import { type FormEvent, useState } from "react";

/**
 * Request a password-reset link.
 *
 * The success screen is shown for ANY submitted address, matching the API's
 * uniform response. Telling the user "no account with that email" here would
 * hand an attacker a free account-enumeration oracle, which is exactly what the
 * server-side wording is designed to avoid — the UI must not undo it.
 */
export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!email.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`${API}/api/auth/forgot-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });
      // 429 is the one case worth surfacing — otherwise the user retries forever.
      if (res.status === 429) {
        setError("Too many requests. Please wait a minute and try again.");
        return;
      }
      setSent(true);
    } catch {
      setError("Couldn't reach the server. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="container flex min-h-[70vh] max-w-md flex-col justify-center py-12">
      {sent ? (
        <div className="rounded-3xl border border-border bg-card/40 p-8 text-center">
          <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-primary/15 text-primary">
            <MailCheck className="size-6" />
          </span>
          <h1 className="mt-4 font-display text-2xl font-bold">Check your inbox</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            If <span className="font-medium text-foreground">{email}</span> has an account, we've
            sent a link to choose a new password. It expires in 15 minutes and can be used once.
          </p>
          <p className="mt-4 text-xs text-muted-foreground">
            Nothing arrived? Check your spam folder, or{" "}
            <button
              type="button"
              onClick={() => setSent(false)}
              className="underline hover:text-foreground"
            >
              try a different address
            </button>
            .
          </p>
          <Button asChild variant="secondary" className="mt-6 w-full">
            <Link href="/login">Back to sign in</Link>
          </Button>
        </div>
      ) : (
        <form onSubmit={submit} className="rounded-3xl border border-border bg-card/40 p-8">
          <Link
            href="/login"
            className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="size-4" /> Back to sign in
          </Link>
          <h1 className="mt-4 font-display text-2xl font-bold">Forgot your password?</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Enter the email address on your account and we'll send you a link to set a new password.
          </p>

          <label htmlFor="email" className="mt-6 block text-sm font-medium">
            Email address
          </label>
          <input
            id="email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="mt-1.5 h-11 w-full rounded-xl border border-input bg-secondary/40 px-3.5 text-sm outline-none transition-colors placeholder:text-muted-foreground/50 focus:border-primary focus:ring-2 focus:ring-primary/25"
          />

          {error ? <p className="mt-3 text-sm text-destructive">{error}</p> : null}

          <Button type="submit" variant="aurora" disabled={busy} className="mt-6 w-full">
            {busy ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
            Send reset link
          </Button>
        </form>
      )}
    </div>
  );
}
