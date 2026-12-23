"use client";

import { Check, Loader2, MapPin, Plus, Star, Trash2, X } from "lucide-react";
import { Select } from "@/components/ui/select";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ApiError, apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { cn } from "@/lib/utils";

type ApiAddress = {
  id: string;
  label: string;
  name: string;
  phone: string;
  line: string;
  city: string;
  state?: string | null;
  pincode: string;
  isDefault: boolean;
};

const EMPTY = {
  label: "Home",
  name: "",
  phone: "",
  line: "",
  city: "",
  state: "",
  pincode: "",
};

export default function AddressesPage() {
  const { isAuthed, ready } = useAuth();
  const [list, setList] = useState<ApiAddress[] | null>(null);
  const [states, setStates] = useState<string[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [draft, setDraft] = useState(EMPTY);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!ready || !isAuthed) return;
    apiFetch<ApiAddress[]>("/api/addresses")
      .then(setList)
      .catch(() => toast.error("Couldn't load your addresses"));
    // The state picker is populated from the same list the API validates
    // against, so it can never offer a value the save would reject.
    apiFetch<{ states: string[] }>("/api/addresses/states")
      .then((r) => setStates(r.states))
      .catch(() => setStates([]));
  }, [ready, isAuthed]);

  const update = (k: keyof typeof EMPTY, v: string) => setDraft((d) => ({ ...d, [k]: v }));

  const addAddress = async () => {
    if (!draft.name || !draft.line || !draft.pincode || !draft.phone || !draft.city) {
      toast.error("Please fill every field");
      return;
    }
    if (!draft.state) {
      // The state decides the tax split on the invoice, so it isn't optional.
      toast.error("Please choose a state");
      return;
    }
    if (!/^\d{6}$/.test(draft.pincode)) {
      toast.error("Pincode must be 6 digits");
      return;
    }
    setBusy(true);
    try {
      await apiFetch<ApiAddress>("/api/addresses", { method: "POST", body: draft });
      setList(await apiFetch<ApiAddress[]>("/api/addresses"));
      setDraft(EMPTY);
      setShowForm(false);
      toast.success("Address added");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Couldn't save the address");
    } finally {
      setBusy(false);
    }
  };

  const remove = async (id: string) => {
    try {
      await apiFetch(`/api/addresses/${id}`, { method: "DELETE" });
      setList(await apiFetch<ApiAddress[]>("/api/addresses"));
      toast("Address removed");
    } catch {
      toast.error("Couldn't remove the address");
    }
  };

  const makeDefault = async (id: string) => {
    try {
      await apiFetch(`/api/addresses/${id}`, { method: "PATCH", body: { isDefault: true } });
      setList(await apiFetch<ApiAddress[]>("/api/addresses"));
      toast.success("Default address updated");
    } catch {
      toast.error("Couldn't update the default");
    }
  };

  if (!ready || (isAuthed && list === null)) {
    return (
      <div className="grid min-h-[40vh] place-items-center">
        <Loader2 className="size-6 animate-spin text-muted-foreground" />
      </div>
    );
  }
  if (!isAuthed) {
    return <p className="text-muted-foreground">Sign in to manage your addresses.</p>;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-3xl font-bold">Saved Addresses</h1>
          <p className="mt-1 text-muted-foreground">Manage your delivery locations.</p>
        </div>
        <Button onClick={() => setShowForm((s) => !s)}>
          {showForm ? <X /> : <Plus />} {showForm ? "Cancel" : "Add new"}
        </Button>
      </div>

      {showForm && (
        <div className="rounded-2xl border border-border bg-card/40 p-5">
          <div className="grid gap-3 sm:grid-cols-2">
            <Input label="Full name" value={draft.name} onChange={(v) => update("name", v)} />
            <Input label="Phone" value={draft.phone} onChange={(v) => update("phone", v)} />
            <div className="sm:col-span-2">
              <Input label="Address" value={draft.line} onChange={(v) => update("line", v)} />
            </div>
            <Input label="City" value={draft.city} onChange={(v) => update("city", v)} />
            {/* Not a <label>: it wraps a listbox widget, not a single form
                control, and label activation would re-open the popup on select. */}
            <div className="block">
              <span className="mb-1.5 block text-sm font-medium">State</span>
              <Select
                ariaLabel="State"
                value={draft.state}
                onChange={(value) => update("state", value)}
                disabled={states.length === 0}
                placeholder="Select a state…"
                options={states.map((s) => ({ value: s, label: s }))}
              />
            </div>
            <Input label="Pincode" value={draft.pincode} onChange={(v) => update("pincode", v)} />
            <div className="sm:col-span-2">
              <p className="mb-1.5 text-sm font-medium">Label</p>
              <div className="flex gap-2">
                {["Home", "Work", "Other"].map((l) => (
                  <button
                    key={l}
                    type="button"
                    onClick={() => update("label", l)}
                    className={cn(
                      "rounded-lg border px-3 py-1.5 text-sm",
                      draft.label === l ? "border-primary bg-primary/10 text-primary" : "border-border",
                    )}
                  >
                    {l}
                  </button>
                ))}
              </div>
            </div>
          </div>
          <Button className="mt-4" variant="aurora" onClick={addAddress} disabled={busy}>
            {busy ? <Loader2 className="animate-spin" /> : <Check />} Save address
          </Button>
        </div>
      )}

      {list && list.length === 0 && !showForm && (
        <p className="text-muted-foreground">No addresses yet — add one for faster checkout.</p>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        {(list ?? []).map((a) => (
          <div key={a.id} className="relative rounded-2xl border border-border bg-card/40 p-5">
            <div className="mb-2 flex items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-md bg-secondary px-2 py-0.5 text-xs font-semibold">
                <MapPin className="size-3" /> {a.label}
              </span>
              {a.isDefault && (
                <span className="inline-flex items-center gap-1 rounded-md bg-primary/15 px-2 py-0.5 text-xs font-semibold text-primary">
                  <Star className="size-3 fill-current" /> Default
                </span>
              )}
            </div>
            <p className="font-semibold">{a.name}</p>
            <p className="mt-1 text-sm text-muted-foreground">{a.line}</p>
            <p className="text-sm text-muted-foreground">
              {[a.city, a.state].filter(Boolean).join(", ")} — {a.pincode}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">{a.phone}</p>
            <div className="mt-4 flex gap-2">
              {!a.isDefault && (
                <Button size="sm" variant="secondary" onClick={() => makeDefault(a.id)}>
                  Set default
                </Button>
              )}
              <Button size="sm" variant="ghost" onClick={() => remove(a.id)}>
                <Trash2 className="size-4" /> Remove
              </Button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function Input({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium">{label}</span>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-10 w-full rounded-lg border border-input bg-secondary/50 px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-ring/30"
      />
    </label>
  );
}
