"use client";

import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { ApiError, apiFetch } from "@/lib/api";
import { Check, Loader2, MapPin, Plus, X } from "lucide-react";
import { type FormEvent, useEffect, useState } from "react";
import { toast } from "sonner";

/**
 * Choose (or add) where the order goes.
 *
 * `state` is a picker, not a text field, and it is required. The tax split on
 * the invoice is decided by comparing it against the company's place of supply,
 * so "KA" or "Bangalore" would silently produce the wrong invoice. The options
 * come from the API, which is also what validates the submission — a value the
 * picker offers can never be one the server rejects.
 */

export type Address = {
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

const EMPTY = { label: "Home", name: "", phone: "", line: "", city: "", state: "", pincode: "" };

export function AddressStep({
  selectedId,
  onSelect,
  onContinue,
}: {
  selectedId: string | null;
  onSelect: (id: string) => void;
  onContinue: () => void;
}) {
  const [list, setList] = useState<Address[] | null>(null);
  const [states, setStates] = useState<string[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [draft, setDraft] = useState(EMPTY);
  const [busy, setBusy] = useState(false);

  // Seeding the selection is a one-time default; re-running when `selectedId`
  // changes would overwrite whatever the shopper just picked.
  // biome-ignore lint/correctness/useExhaustiveDependencies: mount-only by design
  useEffect(() => {
    let cancelled = false;
    apiFetch<Address[]>("/api/addresses")
      .then((rows) => {
        if (cancelled) return;
        setList(rows);
        // Pre-select the default so the common case is a single click.
        if (!selectedId && rows.length > 0) onSelect((rows.find((a) => a.isDefault) ?? rows[0]).id);
        if (rows.length === 0) setShowForm(true);
      })
      .catch(() => {
        if (!cancelled) {
          setList([]);
          toast.error("Couldn't load your saved addresses.");
        }
      });
    apiFetch<{ states: string[] }>("/api/addresses/states")
      .then((r) => !cancelled && setStates(r.states))
      .catch(() => {
        // The picker falls back to disabled; the server still validates.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const set = (k: keyof typeof EMPTY, v: string) => setDraft((d) => ({ ...d, [k]: v }));

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!/^\d{6}$/.test(draft.pincode)) {
      toast.error("Pincode must be 6 digits.");
      return;
    }
    setBusy(true);
    try {
      const created = await apiFetch<Address>("/api/addresses", { method: "POST", body: draft });
      const rows = await apiFetch<Address[]>("/api/addresses");
      setList(rows);
      onSelect(created.id);
      setDraft(EMPTY);
      setShowForm(false);
      toast.success("Address saved.");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Couldn't save that address.");
    } finally {
      setBusy(false);
    }
  }

  if (list === null) {
    return (
      <div className="grid min-h-40 place-items-center rounded-2xl border border-border bg-card/40">
        <Loader2 className="size-5 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="space-y-3">
        {list.map((a) => {
          const active = a.id === selectedId;
          return (
            <button
              key={a.id}
              type="button"
              onClick={() => onSelect(a.id)}
              aria-pressed={active}
              className={`flex w-full gap-3 rounded-2xl border p-4 text-left transition ${
                active
                  ? "border-primary bg-primary/5 ring-1 ring-primary/25"
                  : "border-border bg-card/40 hover:border-primary/40"
              }`}
            >
              <span
                className={`mt-0.5 grid size-5 shrink-0 place-items-center rounded-full border ${
                  active ? "border-primary bg-primary text-primary-foreground" : "border-border"
                }`}
              >
                {active ? <Check className="size-3" /> : null}
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold">{a.name}</span>
                  <span className="rounded-md border border-border bg-secondary/60 px-1.5 py-0.5 text-[11px] text-muted-foreground">
                    {a.label}
                  </span>
                  {a.isDefault ? (
                    <span className="text-[11px] font-medium text-primary">Default</span>
                  ) : null}
                </span>
                <span className="mt-1 block text-sm text-muted-foreground">
                  {[a.line, a.city, a.state, a.pincode].filter(Boolean).join(", ")}
                </span>
                <span className="mt-0.5 block text-sm text-muted-foreground">{a.phone}</span>
                {!a.state ? (
                  <span className="mt-1.5 block text-xs text-amber-600 dark:text-amber-400">
                    This address has no state saved. Add it so your invoice shows the right tax.
                  </span>
                ) : null}
              </span>
            </button>
          );
        })}
      </div>

      {showForm ? (
        <form onSubmit={save} className="rounded-2xl border border-border bg-card/40 p-4">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold">New delivery address</h3>
            {list.length > 0 ? (
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="text-muted-foreground hover:text-foreground"
                aria-label="Cancel"
              >
                <X className="size-4" />
              </button>
            ) : null}
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <Field label="Full name" value={draft.name} onChange={(v) => set("name", v)} required />
            <Field
              label="Phone"
              value={draft.phone}
              onChange={(v) => set("phone", v)}
              type="tel"
              required
            />
            <div className="sm:col-span-2">
              <Field
                label="Address"
                value={draft.line}
                onChange={(v) => set("line", v)}
                placeholder="Flat, building, street, area"
                required
              />
            </div>
            <Field label="City" value={draft.city} onChange={(v) => set("city", v)} required />
            {/* Not a <label>: it wraps a listbox widget, not a single form
                control, and label activation would re-open the popup on select. */}
            <div className="space-y-1.5 text-sm">
              <span className="font-medium">State</span>
              <Select
                ariaLabel="State"
                value={draft.state}
                onChange={(value) => set("state", value)}
                disabled={states.length === 0}
                placeholder="Select a state…"
                options={states.map((s) => ({ value: s, label: s }))}
              />
            </div>
            <Field
              label="Pincode"
              value={draft.pincode}
              onChange={(v) => set("pincode", v.replace(/\D/g, "").slice(0, 6))}
              inputMode="numeric"
              required
            />
            <Field label="Label" value={draft.label} onChange={(v) => set("label", v)} />
          </div>

          <Button type="submit" variant="aurora" className="mt-4" disabled={busy}>
            {busy ? <Loader2 className="size-4 animate-spin" /> : null}
            Save address
          </Button>
        </form>
      ) : (
        <button
          type="button"
          onClick={() => setShowForm(true)}
          className="flex w-full items-center gap-2 rounded-2xl border border-dashed border-border p-4 text-sm font-medium text-muted-foreground transition hover:border-primary/40 hover:text-foreground"
        >
          <Plus className="size-4" /> Add a new address
        </button>
      )}

      <Button
        variant="aurora"
        size="lg"
        className="w-full sm:w-auto"
        disabled={!selectedId}
        onClick={onContinue}
      >
        <MapPin className="size-4" /> Deliver here
      </Button>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  type = "text",
  ...rest
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
  required?: boolean;
  placeholder?: string;
  inputMode?: "numeric" | "text" | "tel";
}) {
  return (
    <label className="space-y-1.5 text-sm">
      <span className="font-medium">{label}</span>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-11 w-full rounded-xl border border-input bg-secondary/40 px-3.5 text-sm outline-none transition-colors placeholder:text-muted-foreground/50 focus:border-primary focus:ring-2 focus:ring-primary/25"
        {...rest}
      />
    </label>
  );
}
