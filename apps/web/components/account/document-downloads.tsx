"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DOC_TYPE_LABELS,
  type EnterpriseDoc,
  getToken,
  listMyDocuments,
  openDocumentPdf,
} from "@/lib/api";
import { Download, FileText, Loader2, ShieldCheck } from "lucide-react";
import { useEffect, useState } from "react";

/**
 * Live "My Documents" panel — the customer's real generated invoices, AWB
 * labels and certificates with one-click PDF download. Each PDF carries a QR
 * code that resolves to /verify/<hash>.
 */
export function DocumentDownloads() {
  const [docs, setDocs] = useState<EnterpriseDoc[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    if (!getToken()) {
      setDocs([]);
      return;
    }
    listMyDocuments()
      .then(setDocs)
      .catch((e) => setError(e?.message ?? "Could not load documents"));
  }, []);

  async function download(id: string) {
    setBusy(id);
    try {
      await openDocumentPdf(id);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Download failed");
    } finally {
      setBusy(null);
    }
  }

  if (docs === null) {
    return (
      <div className="flex items-center gap-2 rounded-2xl border border-border bg-card/40 p-5 text-sm text-muted-foreground">
        <Loader2 className="size-4 animate-spin" /> Loading your documents…
      </div>
    );
  }

  if (docs.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-border bg-card/30 p-5 text-sm text-muted-foreground">
        <FileText className="mb-2 size-5 text-primary" />
        Your invoices and shipping labels will appear here once your orders are confirmed and
        delivered.
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-card/40">
      <div className="flex items-center gap-2 border-b border-border bg-secondary/30 px-5 py-3">
        <ShieldCheck className="size-4 text-primary" />
        <h2 className="font-semibold">My Documents</h2>
        <span className="text-xs text-muted-foreground">· {docs.length} signed PDF(s)</span>
      </div>
      {error ? <p className="px-5 pt-3 text-sm text-destructive">{error}</p> : null}
      <ul className="divide-y divide-border">
        {docs.map((d) => (
          <li key={d.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2 font-medium">
                <FileText className="size-4 text-muted-foreground shrink-0" />
                <span>{DOC_TYPE_LABELS[d.type] ?? d.type}</span>
                <Badge variant="outline" className="font-mono text-[10px]">
                  {d.number}
                </Badge>
              </div>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Issued {new Date(d.issuedAt).toLocaleDateString("en-IN")} · status {d.status}
              </p>
            </div>
            <Button
              size="sm"
              variant="secondary"
              disabled={busy === d.id}
              onClick={() => download(d.id)}
            >
              {busy === d.id ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Download className="size-4" />
              )}
              Download
            </Button>
          </li>
        ))}
      </ul>
    </div>
  );
}
