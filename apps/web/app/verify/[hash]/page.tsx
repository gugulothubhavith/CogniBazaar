"use client";

import { Badge } from "@/components/ui/badge";
import { DOC_TYPE_LABELS, type VerificationResult, verifyDocument } from "@/lib/api";
import { formatINR } from "@/lib/utils";
import { BadgeCheck, FileWarning, Loader2, ShieldCheck, ShieldX } from "lucide-react";
import { use, useEffect, useState } from "react";

/**
 * Public document verification portal. A QR code / barcode on every CogniBazaar
 * invoice, AWB label and certificate encodes this URL (/verify/<hash>). Anyone
 * can confirm a document is authentic and unaltered — no login required.
 */
export default function VerifyPage({ params }: { params: Promise<{ hash: string }> }) {
  const { hash } = use(params);
  const [state, setState] = useState<{
    loading: boolean;
    result?: VerificationResult;
    error?: string;
  }>({ loading: true });

  useEffect(() => {
    let alive = true;
    verifyDocument(hash)
      .then((result) => alive && setState({ loading: false, result }))
      .catch(
        (e) => alive && setState({ loading: false, error: e?.message ?? "Verification failed" }),
      );
    return () => {
      alive = false;
    };
  }, [hash]);

  const r = state.result;
  const authentic = !!r?.valid && !!r?.signatureValid;

  return (
    <div className="mx-auto flex min-h-[70vh] max-w-2xl flex-col items-center justify-center px-4 py-12">
      <div className="w-full overflow-hidden rounded-3xl border border-border bg-card/60 shadow-xl">
        {/* Branded header */}
        <div className="flex items-center gap-3 bg-gradient-to-r from-indigo-600 to-fuchsia-600 px-6 py-5 text-white">
          <ShieldCheck className="size-7" />
          <div>
            <p className="text-lg font-bold leading-tight">CogniBazaar</p>
            <p className="text-xs text-white/80">Document Verification Portal</p>
          </div>
        </div>

        <div className="p-6">
          {state.loading ? (
            <div className="flex items-center gap-3 py-10 text-muted-foreground">
              <Loader2 className="size-5 animate-spin" /> Verifying document…
            </div>
          ) : state.error ? (
            <div className="flex items-center gap-3 py-10 text-destructive">
              <FileWarning className="size-5" /> {state.error}
            </div>
          ) : !r?.valid ? (
            <div className="flex flex-col items-center gap-3 py-10 text-center">
              <ShieldX className="size-12 text-destructive" />
              <p className="text-lg font-semibold">No matching document found</p>
              <p className="text-sm text-muted-foreground">
                This verification code does not match any CogniBazaar document. It may be forged or
                mistyped.
              </p>
              <code className="mt-1 rounded bg-secondary px-2 py-1 text-xs">{hash}</code>
            </div>
          ) : (
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <Badge variant={authentic ? "success" : "accent"} className="gap-1.5">
                  <BadgeCheck className="size-3.5" />
                  {authentic ? "Authentic & Verified" : "Found — signature mismatch"}
                </Badge>
                <span className="text-xs text-muted-foreground">
                  {r.verifiedAt ? new Date(r.verifiedAt).toLocaleString("en-IN") : ""}
                </span>
              </div>

              <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Field label="Document">{DOC_TYPE_LABELS[r.type ?? ""] ?? r.type}</Field>
                <Field label="Number">{r.number}</Field>
                <Field label="Status">{r.status}</Field>
                <Field label="Issued">
                  {r.issuedAt ? new Date(r.issuedAt).toLocaleDateString("en-IN") : "—"}
                </Field>
                {r.seller ? <Field label="Seller">{r.seller}</Field> : null}
                {r.customer ? <Field label="Customer">{r.customer}</Field> : null}
                {r.order ? (
                  <Field label="Order">
                    {r.order.id} · {r.order.status}
                  </Field>
                ) : null}
                {typeof r.total === "number" ? (
                  <Field label="Total">{formatINR(r.total)}</Field>
                ) : null}
              </dl>

              <div
                className={`flex items-center gap-2 rounded-xl px-4 py-3 text-sm ${
                  authentic
                    ? "bg-emerald-500/10 text-emerald-600"
                    : "bg-amber-500/10 text-amber-600"
                }`}
              >
                {authentic ? <ShieldCheck className="size-4" /> : <ShieldX className="size-4" />}
                <span>
                  Digital signature {r.signatureValid ? "valid" : "INVALID"} — the document contents
                  {r.signatureValid ? " have not been altered." : " may have been tampered with."}
                </span>
              </div>
            </div>
          )}
        </div>
      </div>
      <p className="mt-4 text-xs text-muted-foreground">
        Verified against CogniBazaar's signing authority. Forgeries fail the signature check.
      </p>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl bg-secondary/40 px-4 py-3">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 font-medium">{children}</dd>
    </div>
  );
}
