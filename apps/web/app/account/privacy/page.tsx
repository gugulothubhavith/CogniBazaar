"use client";

import { Download, ShieldAlert, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { ApiError, apiFetch, clearSession } from "@/lib/api";
import { useAuth } from "@/lib/auth";

const CONTROLS = [
  { key: "ads", label: "Personalized ads", desc: "Use my activity to tailor advertisements", on: true },
  { key: "tracking", label: "Activity tracking", desc: "Record browsing to improve recommendations", on: true },
  { key: "search", label: "Save search history", desc: "Remember what I search for", on: true },
  { key: "sellers", label: "Share data with sellers", desc: "Allow sellers limited analytics on my orders", on: false },
  { key: "location", label: "Precise location", desc: "Use location for faster delivery estimates", on: false },
];

// Password check sentinels that still prove the password was correct.
const PASSWORD_OK_SENTINELS = ["2FA_REQUIRED", "EMAIL_VERIFICATION_REQUIRED"];

export default function PrivacyPage() {
  const router = useRouter();
  const { user } = useAuth();
  const [state, setState] = useState<Record<string, boolean>>(
    Object.fromEntries(CONTROLS.map((c) => [c.key, c.on])),
  );
  const toggle = (k: string) => setState((s) => ({ ...s, [k]: !s[k] }));

  const [exporting, setExporting] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [password, setPassword] = useState("");
  const [deleting, setDeleting] = useState(false);

  const exportData = async () => {
    setExporting(true);
    try {
      const data = await apiFetch<unknown>("/api/auth/me/export");
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "cognibazaar-data-export.json";
      a.click();
      URL.revokeObjectURL(url);
      toast.success("Your data export has been downloaded");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Export failed. Are you signed in?");
    } finally {
      setExporting(false);
    }
  };

  const deleteAccount = async () => {
    if (!user?.email) {
      toast.error("Sign in to delete your account");
      return;
    }
    if (!password) {
      toast.error("Enter your password to confirm");
      return;
    }
    setDeleting(true);
    try {
      // Re-verify the password before the irreversible call.
      try {
        await apiFetch("/api/auth/login", {
          method: "POST",
          auth: false,
          body: { email: user.email, password },
        });
      } catch (err) {
        const message = err instanceof ApiError ? err.message : "";
        if (!PASSWORD_OK_SENTINELS.includes(message)) {
          toast.error("Password is incorrect");
          return;
        }
      }
      await apiFetch("/api/auth/me", { method: "DELETE" });
      clearSession();
      toast.success("Your account and data have been deleted");
      router.push("/");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Deletion failed. Try again.");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold">Privacy Center</h1>
        <p className="mt-1 text-muted-foreground">
          You&rsquo;re in control of your data — see the{" "}
          <Link href="/legal/privacy" className="underline hover:text-foreground">
            Privacy Policy
          </Link>{" "}
          for how we process it.
        </p>
      </div>

      <div className="rounded-2xl border border-border bg-card/40 p-5">
        <div className="divide-y divide-border">
          {CONTROLS.map((c) => (
            <div key={c.key} className="flex items-center justify-between gap-4 py-3.5">
              <div>
                <p className="font-medium">{c.label}</p>
                <p className="text-sm text-muted-foreground">{c.desc}</p>
              </div>
              <Switch checked={!!state[c.key]} onChange={() => toggle(c.key)} label={c.label} />
            </div>
          ))}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-border bg-card/40 p-5">
          <h2 className="font-semibold">Download your data</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Get a copy of your account, orders, and activity as JSON (DPDP right of access).
          </p>
          <Button className="mt-4" variant="secondary" onClick={exportData} disabled={exporting}>
            <Download className="size-4" /> {exporting ? "Preparing…" : "Download export"}
          </Button>
        </div>

        <div className="rounded-2xl border border-destructive/40 bg-destructive/5 p-5">
          <h2 className="flex items-center gap-2 font-semibold text-destructive">
            <ShieldAlert className="size-4" /> Delete account
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Permanently remove your account and personal data. Order and invoice records required
            by tax law are retained per the Privacy Policy.
          </p>
          {confirming ? (
            <div className="mt-4 space-y-3">
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Confirm your password"
                className="h-11 w-full rounded-xl border border-input bg-secondary/40 px-3.5 text-sm outline-none focus:border-destructive focus:ring-2 focus:ring-destructive/25"
              />
              <div className="flex gap-2">
                <Button variant="destructive" onClick={deleteAccount} disabled={deleting}>
                  <Trash2 className="size-4" /> {deleting ? "Deleting…" : "Delete permanently"}
                </Button>
                <Button
                  variant="ghost"
                  onClick={() => {
                    setConfirming(false);
                    setPassword("");
                  }}
                >
                  Cancel
                </Button>
              </div>
            </div>
          ) : (
            <Button className="mt-4" variant="destructive" onClick={() => setConfirming(true)}>
              <Trash2 className="size-4" /> Delete account
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
