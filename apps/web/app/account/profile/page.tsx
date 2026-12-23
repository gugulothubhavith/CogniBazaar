"use client";

import { Loader2, ShieldCheck } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ApiError, apiFetch, type SessionUser, updateStoredUser } from "@/lib/api";
import { useAuth } from "@/lib/auth";

type Me = {
  id: string;
  name: string;
  email: string;
  role: SessionUser["role"];
  phone: string | null;
  twoFactorEnabled: boolean;
  emailVerifiedAt: string | null;
};

type TwoFaSetup = { secret: string; otpauthUrl: string; qr: string };

export default function ProfilePage() {
  const { isAuthed, ready } = useAuth();
  const [me, setMe] = useState<Me | null>(null);
  const [form, setForm] = useState({ name: "", phone: "" });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!ready || !isAuthed) return;
    apiFetch<Me>("/api/auth/me")
      .then((u) => {
        setMe(u);
        setForm({ name: u.name, phone: u.phone ?? "" });
      })
      .catch(() => toast.error("Couldn't load your profile"));
  }, [ready, isAuthed]);

  const save = async () => {
    if (form.name.trim().length < 2) {
      toast.error("Name must be at least 2 characters");
      return;
    }
    setSaving(true);
    try {
      const updated = await apiFetch<Me>("/api/auth/me", {
        method: "PATCH",
        body: { name: form.name.trim(), phone: form.phone.trim() },
      });
      setMe(updated);
      updateStoredUser({ id: updated.id, name: updated.name, email: updated.email, role: updated.role });
      toast.success("Profile updated");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Update failed");
    } finally {
      setSaving(false);
    }
  };

  if (!ready || (isAuthed && !me)) {
    return (
      <div className="grid min-h-[40vh] place-items-center">
        <Loader2 className="size-6 animate-spin text-muted-foreground" />
      </div>
    );
  }
  if (!isAuthed) {
    return <p className="text-muted-foreground">Sign in to edit your profile.</p>;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold">Edit Profile</h1>
        <p className="mt-1 text-muted-foreground">Update your personal information.</p>
      </div>

      <div className="rounded-2xl border border-border bg-card/40 p-6">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Full name">
            <input
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              className="field"
            />
          </Field>
          <Field label="Email">
            <input value={me?.email ?? ""} disabled className="field opacity-70" />
            <span className="mt-1 block text-xs text-muted-foreground">
              {me?.emailVerifiedAt ? "Verified" : "Unverified"} · email changes aren't supported yet
            </span>
          </Field>
          <Field label="Phone">
            <input
              value={form.phone}
              onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
              placeholder="+91 98765 43210"
              className="field"
            />
          </Field>
        </div>

        <Button className="mt-6" variant="aurora" onClick={save} disabled={saving}>
          {saving && <Loader2 className="size-4 animate-spin" />} Save changes
        </Button>
      </div>

      {me && <TwoFactorCard enabled={me.twoFactorEnabled} onChange={(v) => setMe({ ...me, twoFactorEnabled: v })} />}

      <style>{`.field{height:2.5rem;width:100%;border-radius:0.5rem;border:1px solid hsl(var(--input));background:hsl(var(--secondary)/0.5);padding:0 0.75rem;font-size:0.875rem;outline:none}.field:focus{border-color:hsl(var(--primary))}`}</style>
    </div>
  );
}

/** Real TOTP 2FA management against /api/security/2fa/*. */
function TwoFactorCard({ enabled, onChange }: { enabled: boolean; onChange: (v: boolean) => void }) {
  const [setup, setSetup] = useState<TwoFaSetup | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [disabling, setDisabling] = useState(false);

  const startSetup = async () => {
    setBusy(true);
    try {
      setSetup(await apiFetch<TwoFaSetup>("/api/security/2fa/setup", { method: "POST" }));
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Couldn't start 2FA setup");
    } finally {
      setBusy(false);
    }
  };

  const confirm = async (action: "enable" | "disable") => {
    if (code.length !== 6) {
      toast.error("Enter the 6-digit code from your authenticator app");
      return;
    }
    setBusy(true);
    try {
      await apiFetch(`/api/security/2fa/${action}`, { method: "POST", body: { token: code } });
      onChange(action === "enable");
      setSetup(null);
      setDisabling(false);
      setCode("");
      toast.success(action === "enable" ? "Two-factor authentication enabled" : "2FA disabled");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Invalid code");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-2xl border border-border bg-card/40 p-6">
      <h2 className="flex items-center gap-2 font-display text-lg font-bold">
        <ShieldCheck className="size-5 text-primary" /> Security
      </h2>
      <div className="mt-4 flex items-center justify-between gap-4">
        <div>
          <p className="font-medium">Two-factor authentication</p>
          <p className="text-sm text-muted-foreground">
            {enabled
              ? "Enabled — a TOTP code is required at sign-in."
              : "Add a second step at sign-in with an authenticator app."}
          </p>
        </div>
        {enabled ? (
          <Button variant="secondary" size="sm" onClick={() => setDisabling((v) => !v)}>
            {disabling ? "Cancel" : "Disable"}
          </Button>
        ) : (
          <Button variant="secondary" size="sm" onClick={startSetup} disabled={busy || !!setup}>
            Enable
          </Button>
        )}
      </div>

      {setup && (
        <div className="mt-5 rounded-xl border border-border bg-secondary/30 p-4">
          <p className="text-sm font-medium">
            Scan this QR with Google Authenticator, 1Password, or any TOTP app, then enter the code.
          </p>
          {/* biome-ignore lint/a11y/useAltText: QR described by surrounding text */}
          <img src={setup.qr} alt="2FA QR code" className="mt-3 size-40 rounded-lg bg-white p-2" />
          <p className="mt-2 break-all text-xs text-muted-foreground">Secret: {setup.secret}</p>
          <CodeRow code={code} setCode={setCode} busy={busy} onSubmit={() => confirm("enable")} label="Verify & enable" />
        </div>
      )}

      {disabling && (
        <div className="mt-5 rounded-xl border border-destructive/40 bg-destructive/5 p-4">
          <p className="text-sm font-medium">Enter a current code to disable 2FA.</p>
          <CodeRow code={code} setCode={setCode} busy={busy} onSubmit={() => confirm("disable")} label="Disable 2FA" />
        </div>
      )}
    </div>
  );
}

function CodeRow({
  code,
  setCode,
  busy,
  onSubmit,
  label,
}: {
  code: string;
  setCode: (v: string) => void;
  busy: boolean;
  onSubmit: () => void;
  label: string;
}) {
  return (
    <div className="mt-3 flex gap-2">
      <input
        value={code}
        onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
        inputMode="numeric"
        maxLength={6}
        placeholder="123456"
        className="h-10 w-32 rounded-lg border border-input bg-secondary/50 px-3 text-center font-mono text-sm tracking-widest outline-none focus:border-primary"
      />
      <Button size="sm" onClick={onSubmit} disabled={busy || code.length !== 6}>
        {busy && <Loader2 className="size-4 animate-spin" />} {label}
      </Button>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium">{label}</span>
      {children}
    </label>
  );
}
