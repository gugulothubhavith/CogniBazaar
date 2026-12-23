"use client";

import { PasswordField } from "@/components/auth/password-field";
import { Button } from "@/components/ui/button";
import { ApiError, apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { KeyRound, Loader2, LogOut, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { type FormEvent, useState } from "react";
import { toast } from "sonner";

/**
 * Account security: change password, plus links to the existing two-factor and
 * device management surfaces.
 *
 * Changing a password signs out every other session, so that consequence is
 * stated before the user commits rather than discovered afterwards on their
 * phone.
 */
export default function SecurityPage() {
  const { user, isAuthed, ready } = useAuth();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [strong, setStrong] = useState(false);
  const [busy, setBusy] = useState(false);

  const mismatch = confirm.length > 0 && confirm !== next;

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!current || !next || mismatch) return;
    setBusy(true);
    try {
      await apiFetch("/api/auth/change-password", {
        method: "POST",
        body: { currentPassword: current, newPassword: next },
      });
      toast.success("Password changed. You've been signed out on every other device.");
      setCurrent("");
      setNext("");
      setConfirm("");
    } catch (err) {
      // The API returns a list of policy problems; join them into one message.
      const msg =
        err instanceof ApiError ? err.message : "Couldn't change your password. Please try again.";
      toast.error(msg);
    } finally {
      setBusy(false);
    }
  }

  if (!ready) return <div className="min-h-[40vh]" />;

  if (!isAuthed) {
    return (
      <div className="rounded-2xl border border-border bg-card/40 p-6 text-sm text-muted-foreground">
        <p>Sign in to manage your account security.</p>
        <Button asChild variant="aurora" className="mt-4">
          <Link href="/login">Sign in</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold">Security</h1>
        <p className="mt-1 text-muted-foreground">
          Manage the password and protections on {user?.email}.
        </p>
      </div>

      <form onSubmit={submit} className="rounded-2xl border border-border bg-card/40 p-6">
        <div className="flex items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/15 text-primary">
            <KeyRound className="size-5" />
          </span>
          <div>
            <h2 className="font-semibold">Change password</h2>
            <p className="text-sm text-muted-foreground">
              You'll stay signed in here, and be signed out on every other device.
            </p>
          </div>
        </div>

        <div className="mt-6 grid gap-4 sm:max-w-md">
          <div className="space-y-1.5">
            <label htmlFor="current" className="text-sm font-medium">
              Current password
            </label>
            <input
              id="current"
              type="password"
              autoComplete="current-password"
              value={current}
              onChange={(e) => setCurrent(e.target.value)}
              className="h-11 w-full rounded-xl border border-input bg-secondary/40 px-3.5 text-sm outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-primary/25"
            />
          </div>

          <PasswordField
            value={next}
            onChange={setNext}
            label="New password"
            email={user?.email}
            name={user?.name}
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

          <Button
            type="submit"
            variant="aurora"
            disabled={busy || !current || mismatch || !strong}
            className="w-full sm:w-auto"
          >
            {busy ? <Loader2 className="size-4 animate-spin" /> : null}
            Change password
          </Button>
        </div>

        <p className="mt-4 text-xs text-muted-foreground">
          Forgotten your current password?{" "}
          <Link href="/forgot-password" className="underline hover:text-foreground">
            Reset it by email
          </Link>{" "}
          instead.
        </p>
      </form>

      <div className="grid gap-4 sm:grid-cols-2">
        <Link
          href="/account/profile"
          className="rounded-2xl border border-border bg-card/40 p-6 transition-colors hover:border-primary/40"
        >
          <span className="grid size-10 place-items-center rounded-xl bg-primary/15 text-primary">
            <ShieldCheck className="size-5" />
          </span>
          <h2 className="mt-3 font-semibold">Two-factor authentication</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Require a code from your authenticator app at every sign-in.
          </p>
        </Link>

        <Link
          href="/account/devices"
          className="rounded-2xl border border-border bg-card/40 p-6 transition-colors hover:border-primary/40"
        >
          <span className="grid size-10 place-items-center rounded-xl bg-primary/15 text-primary">
            <LogOut className="size-5" />
          </span>
          <h2 className="mt-3 font-semibold">Devices &amp; sessions</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            See where you're signed in and sign out of other devices.
          </p>
        </Link>
      </div>
    </div>
  );
}
