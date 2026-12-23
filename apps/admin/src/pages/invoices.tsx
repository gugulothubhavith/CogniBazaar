import { PageHeader, QueryState } from "@/components/page";
import { Modal } from "@/components/ui/modal";
import { Badge, Button, Card, Spinner, StatePanel } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { ApiError, api } from "@/lib/api";
import type { Invoice, InvoiceFull } from "@/lib/types";
import { useQuery } from "@tanstack/react-query";
import { Printer, Receipt } from "lucide-react";
import { useState } from "react";

type BadgeTone = "default" | "primary" | "accent" | "success" | "warning" | "destructive" | "muted";

const inr = (n: number) => `₹${n.toLocaleString("en-IN")}`;

const statusTone = (status: string): BadgeTone => {
  if (status === "paid") return "success";
  if (status === "due") return "warning";
  if (status === "refunded") return "muted";
  return "default";
};

// Render an arbitrary address bag (Record<string, unknown>) defensively.
function AddressBlock({
  title,
  address,
}: {
  title: string;
  address?: Record<string, unknown> | null;
}) {
  const lines = address
    ? Object.values(address)
        .map((v) => String(v ?? "").trim())
        .filter(Boolean)
    : [];
  return (
    <div>
      <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{title}</p>
      {lines.length === 0 ? (
        <p className="text-sm text-muted-foreground">—</p>
      ) : (
        <div className="text-sm leading-relaxed">
          {lines.map((line, idx) => (
            <p key={`${title}-${idx}`}>{line}</p>
          ))}
        </div>
      )}
    </div>
  );
}

// Deterministic faux barcode: thin/thick bars derived from char codes.
function Barcode({ value }: { value: string }) {
  return (
    <div className="flex h-10 items-end gap-px" aria-label={`Barcode ${value}`}>
      {value.split("").flatMap((ch, idx) => {
        const code = ch.charCodeAt(0);
        return [0, 1, 2].map((b) => {
          const wide = (code >> b) & 1;
          return (
            <span
              key={`${idx}-${b}`}
              className="h-full bg-foreground"
              style={{ width: wide ? 3 : 1 }}
            />
          );
        });
      })}
    </div>
  );
}

function InvoiceDocument({ inv }: { inv: InvoiceFull }) {
  const company = inv.company ?? {};
  const c = (key: string) => String(company[key] ?? "");
  const tb = inv.taxBreakdown;
  const grandTotal = inv.total;

  return (
    <div className="space-y-6 rounded-xl bg-white p-6 text-slate-900">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="font-display text-xl font-bold">{c("name") || "CogniBazaar"}</p>
          <p className="text-xs text-slate-500">{c("address")}</p>
          <p className="text-xs text-slate-500">
            {c("email")} {c("phone") && `· ${c("phone")}`}
          </p>
          {c("gstin") && <p className="text-xs text-slate-500">GSTIN: {c("gstin")}</p>}
        </div>
        <div className="text-right">
          <p className="text-lg font-bold">TAX INVOICE</p>
          <p className="font-mono text-sm">{inv.number}</p>
          <p className="text-xs text-slate-500">
            {new Date(inv.issuedAt).toLocaleDateString("en-IN")}
          </p>
          <div className="mt-1 inline-flex rounded bg-slate-100 px-2 py-0.5 text-[11px] font-semibold uppercase">
            {inv.status}
          </div>
        </div>
      </div>

      {/* Barcode + QR */}
      <div className="flex items-end justify-between gap-4 border-y border-slate-200 py-3">
        <div>
          <Barcode value={inv.barcode} />
          <p className="mt-1 font-mono text-[11px] tracking-widest text-slate-500">{inv.barcode}</p>
        </div>
        <div className="grid size-20 place-items-center rounded border border-slate-300 bg-slate-50 p-1 text-center">
          <span className="break-all font-mono text-[7px] leading-tight text-slate-500">
            {inv.qrPayload}
          </span>
        </div>
      </div>

      {/* Customer + addresses */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div>
          <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">Billed to</p>
          <p className="text-sm font-semibold">{inv.customer.name}</p>
          <p className="text-sm text-slate-600">{inv.customer.email}</p>
          {inv.customer.phone && <p className="text-sm text-slate-600">{inv.customer.phone}</p>}
        </div>
        <AddressBlock title="Billing address" address={inv.billingAddress} />
        <AddressBlock title="Shipping address" address={inv.shippingAddress} />
      </div>

      {/* Line items */}
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-slate-300 text-left text-xs uppercase text-slate-500">
            <th className="py-1.5">Item</th>
            <th className="py-1.5 text-right">Qty</th>
            <th className="py-1.5 text-right">Price</th>
            <th className="py-1.5 text-right">Total</th>
          </tr>
        </thead>
        <tbody>
          {inv.items.map((item, idx) => (
            <tr key={`${item.title}-${idx}`} className="border-b border-slate-100">
              <td className="py-2">{item.title}</td>
              <td className="py-2 text-right">{item.qty}</td>
              <td className="py-2 text-right">{inr(item.price)}</td>
              <td className="py-2 text-right font-medium">{inr(item.lineTotal)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* Tax breakdown */}
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-slate-300 text-left text-xs uppercase text-slate-500">
            <th className="py-1.5">Taxable value</th>
            <th className="py-1.5 text-right">Rate</th>
            <th className="py-1.5 text-right">CGST</th>
            <th className="py-1.5 text-right">SGST</th>
            <th className="py-1.5 text-right">Total tax</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td className="py-2">{inr(tb.taxableValue)}</td>
            <td className="py-2 text-right">{tb.taxRate}%</td>
            <td className="py-2 text-right">{inr(tb.cgst)}</td>
            <td className="py-2 text-right">{inr(tb.sgst)}</td>
            <td className="py-2 text-right font-medium">{inr(tb.totalTax)}</td>
          </tr>
        </tbody>
      </table>

      {/* Totals */}
      <div className="ml-auto w-full max-w-xs space-y-1.5 text-sm">
        <div className="flex justify-between">
          <span className="text-slate-500">Subtotal</span>
          <span>{inr(inv.subtotal)}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-500">Delivery</span>
          <span>{inr(inv.deliveryCharge)}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-500">Discount</span>
          <span>−{inr(inv.discountTotal)}</span>
        </div>
        <div className="flex justify-between border-t border-slate-300 pt-1.5 text-base font-bold">
          <span>Grand total</span>
          <span>{inr(grandTotal)}</span>
        </div>
      </div>

      {/* Footer */}
      <div className="border-t border-slate-200 pt-3 text-[11px] leading-relaxed text-slate-500">
        {c("returnPolicy") && <p>Returns: {c("returnPolicy")}</p>}
        {c("warranty") && <p>Warranty: {c("warranty")}</p>}
        {c("support") && <p>Support: {c("support")}</p>}
      </div>
    </div>
  );
}

function InvoiceModal({ id, onClose }: { id: string; onClose: () => void }) {
  const toast = useToast();
  const fullQ = useQuery({
    queryKey: ["invoice-full", id],
    queryFn: () => api.invoiceFull(id),
    enabled: !!id,
  });
  const [printing, setPrinting] = useState(false);

  const print = async () => {
    setPrinting(true);
    try {
      const { html } = await api.invoiceHtml(id);
      // Print via a hidden same-origin iframe: no pop-up blocker involvement,
      // no document.write, and the invoice never becomes a dangling tab.
      const frame = document.createElement("iframe");
      frame.style.position = "fixed";
      frame.style.right = "0";
      frame.style.bottom = "0";
      frame.style.width = "0";
      frame.style.height = "0";
      frame.style.border = "0";
      frame.srcdoc = html;
      frame.onload = () => {
        frame.contentWindow?.focus();
        frame.contentWindow?.print();
        // Leave the frame mounted long enough for the print dialog to consume it.
        setTimeout(() => frame.remove(), 60_000);
      };
      document.body.appendChild(frame);
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : "Couldn't open the printable invoice.");
    } finally {
      setPrinting(false);
    }
  };

  return (
    <Modal open onClose={onClose} title="Invoice" className="max-w-3xl">
      <QueryState isLoading={fullQ.isLoading} error={fullQ.error}>
        {fullQ.data && (
          <div className="space-y-4">
            <div className="flex justify-end">
              <Button variant="aurora" size="sm" onClick={print} loading={printing}>
                <Printer /> Print / Open HTML
              </Button>
            </div>
            <InvoiceDocument inv={fullQ.data} />
          </div>
        )}
      </QueryState>
    </Modal>
  );
}

export function InvoicesPage() {
  const invoicesQ = useQuery({ queryKey: ["invoices"], queryFn: () => api.invoices() });
  const [viewing, setViewing] = useState<string | null>(null);

  const invoices = invoicesQ.data ?? [];

  return (
    <div>
      <PageHeader
        title="Invoices"
        description="GST-compliant invoice engine — view, inspect tax breakdowns and print professional invoice documents."
      />

      <QueryState isLoading={invoicesQ.isLoading} error={invoicesQ.error}>
        {invoices.length === 0 ? (
          <StatePanel title="No invoices yet" icon={<Receipt />}>
            Invoices are generated automatically as orders are paid.
          </StatePanel>
        ) : (
          <div className="space-y-2.5">
            {invoices.map((inv: Invoice) => (
              <Card key={inv.id} className="flex items-center gap-4 p-4">
                <div className="grid size-12 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-violet-500/30 to-fuchsia-500/30">
                  <Receipt className="size-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <p className="font-mono font-semibold tracking-wide">{inv.number}</p>
                    <Badge tone={statusTone(inv.status)}>{inv.status}</Badge>
                  </div>
                  <p className="truncate text-sm text-muted-foreground">
                    Order {inv.orderId} · {new Date(inv.issuedAt).toLocaleDateString("en-IN")}
                  </p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="font-display font-bold">{inr(inv.total)}</p>
                </div>
                <Button variant="outline" size="sm" onClick={() => setViewing(inv.id)}>
                  View
                </Button>
              </Card>
            ))}
          </div>
        )}
      </QueryState>

      {invoicesQ.isFetching && !invoicesQ.isLoading && (
        <div className="mt-3 flex justify-center">
          <Spinner />
        </div>
      )}

      {viewing && <InvoiceModal id={viewing} onClose={() => setViewing(null)} />}
    </div>
  );
}
