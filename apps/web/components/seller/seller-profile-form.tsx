"use client";

import { Save } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ImageUpload } from "@/components/ui/image-upload";
import { Select } from "@/components/ui/select";
import { ApiError } from "@/lib/api";
import { CATEGORIES } from "@/lib/categories";
import { type SellerProfile, useUpdateSellerProfile } from "@/lib/data/use-seller";

const inputCls =
  "h-11 w-full rounded-xl border border-input bg-secondary/40 px-3.5 text-sm outline-none transition-colors placeholder:text-muted-foreground/50 hover:border-border focus:border-primary focus:ring-2 focus:ring-primary/25";

type FormState = {
  name: string;
  description: string;
  logo: string;
  banner: string;
  phone: string;
  email: string;
  region: string;
  addressLine: string;
  city: string;
  state: string;
  pincode: string;
  gstin: string;
  pan: string;
  website: string;
  bankName: string;
  bankAccount: string;
  ifsc: string;
  categorySlug: string;
};

function fromProfile(p: SellerProfile): FormState {
  return {
    name: p.name ?? "",
    description: p.description ?? "",
    logo: p.logo ?? "",
    banner: p.banner ?? "",
    phone: p.phone ?? "",
    email: p.email ?? "",
    region: p.region ?? "",
    addressLine: p.addressLine ?? "",
    city: p.city ?? "",
    state: p.state ?? "",
    pincode: p.pincode ?? "",
    gstin: p.gstin ?? "",
    pan: p.pan ?? "",
    website: p.website ?? "",
    bankName: p.bankName ?? "",
    bankAccount: p.bankAccount ?? "",
    ifsc: p.ifsc ?? "",
    categorySlug: p.categorySlug ?? CATEGORIES[0]?.slug ?? "electronics",
  };
}

export function SellerProfileForm({ profile }: { profile: SellerProfile }) {
  const [form, setForm] = useState<FormState>(() => fromProfile(profile));
  const update = useUpdateSellerProfile();
  const set = (patch: Partial<FormState>) => setForm((f) => ({ ...f, ...patch }));

  const save = async () => {
    try {
      await update.mutateAsync(form);
      toast.success("Profile saved");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Couldn't save profile");
    }
  };

  return (
    <div className="space-y-5 rounded-2xl border border-border bg-card/40 p-5">
      <h2 className="font-display text-lg font-bold">Store profile</h2>

      <div className="grid gap-4 sm:grid-cols-2">
        <ImageUpload label="Logo" value={form.logo} onChange={(v) => set({ logo: v })} />
        <ImageUpload label="Banner" value={form.banner} onChange={(v) => set({ banner: v })} />
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Store name">
          <input className={inputCls} value={form.name} onChange={(e) => set({ name: e.target.value })} />
        </Field>
        <Field label="Primary category">
          <Select
            ariaLabel="Primary category"
            value={form.categorySlug}
            onChange={(v) => set({ categorySlug: v })}
            options={CATEGORIES.map((c) => ({ value: c.slug, label: c.name }))}
          />
        </Field>
      </div>

      <Field label="Description">
        <textarea
          rows={3}
          className="w-full rounded-xl border border-input bg-secondary/40 px-3.5 py-2.5 text-sm outline-none placeholder:text-muted-foreground/50 focus:border-primary focus:ring-2 focus:ring-primary/25"
          value={form.description}
          onChange={(e) => set({ description: e.target.value })}
        />
      </Field>

      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Phone">
          <input className={inputCls} value={form.phone} onChange={(e) => set({ phone: e.target.value })} />
        </Field>
        <Field label="Email">
          <input className={inputCls} value={form.email} onChange={(e) => set({ email: e.target.value })} />
        </Field>
        <Field label="Website">
          <input className={inputCls} value={form.website} onChange={(e) => set({ website: e.target.value })} />
        </Field>
        <Field label="Region">
          <input className={inputCls} value={form.region} onChange={(e) => set({ region: e.target.value })} />
        </Field>
      </div>

      <Field label="Address line">
        <input className={inputCls} value={form.addressLine} onChange={(e) => set({ addressLine: e.target.value })} />
      </Field>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="City">
          <input className={inputCls} value={form.city} onChange={(e) => set({ city: e.target.value })} />
        </Field>
        <Field label="State">
          <input className={inputCls} value={form.state} onChange={(e) => set({ state: e.target.value })} />
        </Field>
        <Field label="Pincode">
          <input className={inputCls} value={form.pincode} onChange={(e) => set({ pincode: e.target.value })} />
        </Field>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="GSTIN">
          <input className={inputCls} value={form.gstin} onChange={(e) => set({ gstin: e.target.value })} />
        </Field>
        <Field label="PAN">
          <input className={inputCls} value={form.pan} onChange={(e) => set({ pan: e.target.value })} />
        </Field>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Bank name">
          <input className={inputCls} value={form.bankName} onChange={(e) => set({ bankName: e.target.value })} />
        </Field>
        <Field label="Account no.">
          <input className={inputCls} value={form.bankAccount} onChange={(e) => set({ bankAccount: e.target.value })} />
        </Field>
        <Field label="IFSC">
          <input className={inputCls} value={form.ifsc} onChange={(e) => set({ ifsc: e.target.value })} />
        </Field>
      </div>

      <Button variant="aurora" onClick={save} disabled={update.isPending}>
        <Save /> {update.isPending ? "Saving…" : "Save profile"}
      </Button>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-1.5">
      <span className="text-xs font-medium text-muted-foreground">{label}</span>
      {children}
    </label>
  );
}
