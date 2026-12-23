import { Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";

// Hardcoded company / seller block printed on every invoice.
const COMPANY = {
  name: "CogniBazaar Retail Pvt Ltd",
  gstin: "29ABCDE1234F1Z5",
  address: "4th Floor, Prestige Tower, MG Road, Bengaluru, Karnataka 560001, India",
  support: "support@cognibazaar.com",
  returnPolicy: "7-day easy returns",
  warranty: "Manufacturer warranty applies",
} as const;

// Free-shipping threshold (₹) — below this a flat delivery charge applies.
const FREE_SHIP_THRESHOLD = 499;
const DELIVERY_CHARGE = 49;

@Injectable()
export class InvoicesService {
  constructor(private readonly prisma: PrismaService) {}

  // ── Admin list ──
  list(status?: string, take?: number) {
    return this.prisma.invoice.findMany({
      where: status ? { status } : undefined,
      orderBy: { issuedAt: "desc" },
      take: take ?? undefined,
    });
  }

  // ── Rich invoice document ──
  async full(id: string) {
    const invoice = await this.prisma.invoice.findUnique({ where: { id } });
    if (!invoice) throw new NotFoundException("Invoice not found");

    // Pull related order (+ items), customer and default address in parallel.
    const [order, user, address] = await Promise.all([
      this.prisma.order.findUnique({ where: { id: invoice.orderId }, include: { items: true } }),
      this.prisma.user.findUnique({ where: { id: invoice.userId } }),
      this.prisma.address.findFirst({
        where: { userId: invoice.userId },
        orderBy: { isDefault: "desc" }, // default address first
      }),
    ]);

    const items = order?.items ?? [];
    const lineItems = items.map((it) => ({
      title: it.title,
      emoji: it.emoji,
      qty: it.qty,
      price: it.price,
      lineTotal: it.price * it.qty,
    }));

    const itemsSum = lineItems.reduce((s, l) => s + l.lineTotal, 0);
    const deliveryCharge = this.deliveryCharge(invoice.total);
    const discountTotal = this.discountTotal(order?.total ?? 0, itemsSum);
    const tax = this.taxBreakdown(invoice);
    const addr = address ? this.addressBlock(address) : null;

    return {
      // ── core invoice fields ──
      id: invoice.id,
      number: invoice.number,
      orderId: invoice.orderId,
      userId: invoice.userId,
      subtotal: invoice.subtotal,
      taxRate: invoice.taxRate,
      cgst: tax.cgst,
      sgst: tax.sgst,
      // igst consideration: intra-state (default) keeps cgst/sgst split; igst stays 0.
      igst: 0,
      total: invoice.total,
      status: invoice.status,
      issuedAt: invoice.issuedAt,

      // ── render hints ──
      barcode: invoice.number,
      qrPayload: this.qrPayload(invoice),

      // ── parties ──
      customer: user ? { name: user.name, email: user.email, phone: user.phone } : null,
      billingAddress: addr,
      shippingAddress: addr,
      company: COMPANY,
      seller: COMPANY,

      // ── order summary ──
      order: {
        id: order?.id ?? invoice.orderId,
        status: order?.status ?? null,
        trackingId: order?.trackingId ?? null,
        courier: order?.courier ?? null,
        placedAt: order?.createdAt ?? null,
        lineItems,
        itemsSum,
        deliveryCharge,
        discountTotal,
        paymentDetails: { method: "Prepaid", status: invoice.status },
      },

      // ── tax ──
      taxBreakdown: tax,
    };
  }

  // ── Self-contained printable HTML ──
  async html(id: string): Promise<{ html: string }> {
    const doc = await this.full(id);
    return { html: this.renderHtml(doc) };
  }

  // ── derivation helpers ──

  /** GST split: cgst = sgst = taxAmount/2, where taxAmount = total - subtotal. */
  private taxBreakdown(invoice: { subtotal: number; total: number; taxRate: number }) {
    const taxAmount = Math.max(0, Math.round(invoice.total - invoice.subtotal));
    const cgst = Math.floor(taxAmount / 2);
    const sgst = taxAmount - cgst;
    return {
      taxableValue: invoice.subtotal,
      taxRate: invoice.taxRate,
      cgst,
      sgst,
      totalTax: cgst + sgst,
    };
  }

  /** Free delivery at/above the threshold, else a flat charge. */
  private deliveryCharge(total: number) {
    return total >= FREE_SHIP_THRESHOLD ? 0 : DELIVERY_CHARGE;
  }

  /** Discount = positive gap between summed line items and the order total (0 otherwise). */
  private discountTotal(orderTotal: number, itemsSum: number) {
    if (!itemsSum || !orderTotal) return 0;
    return Math.max(0, this.round(itemsSum - orderTotal));
  }

  /** Compact payload the caller renders as a QR code. */
  private qrPayload(invoice: { number: string; total: number; issuedAt: Date }) {
    return JSON.stringify({
      number: invoice.number,
      total: invoice.total,
      gstin: COMPANY.gstin,
      issuedAt: invoice.issuedAt,
    });
  }

  private addressBlock(a: {
    label: string;
    name: string;
    phone: string;
    line: string;
    city: string;
    pincode: string;
    isDefault: boolean;
  }) {
    return {
      label: a.label,
      name: a.name,
      phone: a.phone,
      line: a.line,
      city: a.city,
      pincode: a.pincode,
      isDefault: a.isDefault,
    };
  }

  private round(n: number) {
    return Math.round(n * 100) / 100;
  }

  // ── printable HTML renderer (inline CSS, no external deps) ──
  private renderHtml(doc: Awaited<ReturnType<InvoicesService["full"]>>): string {
    const inr = (n: number) => `₹${Number(n).toLocaleString("en-IN")}`;
    const esc = (s: unknown) =>
      String(s ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");

    const addr = (a: typeof doc.billingAddress) =>
      a
        ? `${esc(a.name)}<br/>${esc(a.line)}<br/>${esc(a.city)} — ${esc(a.pincode)}<br/>☎ ${esc(a.phone)}`
        : "<span style='color:#94a3b8'>No address on file</span>";

    const itemRows = doc.order.lineItems
      .map(
        (l, i) => `<tr>
          <td>${i + 1}</td>
          <td>${esc(l.emoji)} ${esc(l.title)}</td>
          <td style="text-align:center">${l.qty}</td>
          <td style="text-align:right">${inr(l.price)}</td>
          <td style="text-align:right">${inr(l.lineTotal)}</td>
        </tr>`,
      )
      .join("");

    return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8"/>
<meta name="viewport" content="width=device-width, initial-scale=1"/>
<title>Invoice ${esc(doc.number)}</title>
<style>
  * { box-sizing: border-box; }
  body { font-family: -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; color: #0f172a; margin: 0; background: #f1f5f9; }
  .sheet { max-width: 820px; margin: 24px auto; background: #fff; padding: 36px; border-radius: 12px; box-shadow: 0 4px 24px rgba(15,23,42,.08); }
  .head { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; flex-wrap: wrap; border-bottom: 3px solid #4f46e5; padding-bottom: 18px; }
  .brand { font-size: 22px; font-weight: 800; color: #4f46e5; letter-spacing: -.5px; }
  .muted { color: #64748b; font-size: 13px; line-height: 1.5; }
  .title { text-align: right; }
  .title h1 { margin: 0; font-size: 26px; letter-spacing: 2px; color: #0f172a; }
  .badge { display: inline-block; padding: 3px 12px; border-radius: 999px; font-size: 12px; font-weight: 700; text-transform: uppercase; background: #dcfce7; color: #166534; }
  .grid { display: flex; gap: 24px; flex-wrap: wrap; margin: 24px 0; }
  .card { flex: 1; min-width: 220px; }
  .card h3 { margin: 0 0 6px; font-size: 12px; text-transform: uppercase; letter-spacing: 1px; color: #94a3b8; }
  table { width: 100%; border-collapse: collapse; margin-top: 8px; font-size: 14px; }
  th, td { padding: 10px 8px; border-bottom: 1px solid #e2e8f0; }
  th { text-align: left; background: #f8fafc; font-size: 12px; text-transform: uppercase; letter-spacing: .5px; color: #475569; }
  .totals { margin-left: auto; max-width: 320px; margin-top: 16px; }
  .totals .row { display: flex; justify-content: space-between; padding: 6px 0; font-size: 14px; }
  .totals .grand { border-top: 2px solid #0f172a; margin-top: 6px; padding-top: 10px; font-size: 18px; font-weight: 800; }
  .codes { display: flex; gap: 18px; align-items: center; flex-wrap: wrap; margin: 24px 0; }
  .qr { width: 120px; height: 120px; border: 2px dashed #cbd5e1; border-radius: 8px; display: flex; align-items: center; justify-content: center; padding: 8px; font-size: 8px; word-break: break-all; color: #475569; text-align: center; }
  .barcode { font-family: "Libre Barcode 39", monospace; letter-spacing: 4px; }
  .barcode .bars { font-size: 34px; font-family: monospace; letter-spacing: 1px; }
  .foot { margin-top: 28px; border-top: 1px solid #e2e8f0; padding-top: 16px; font-size: 12px; color: #64748b; line-height: 1.6; }
  @media print { body { background: #fff; } .sheet { box-shadow: none; margin: 0; } }
</style>
</head>
<body>
  <div class="sheet">
    <div class="head">
      <div>
        <div class="brand">${esc(COMPANY.name)}</div>
        <div class="muted">${esc(COMPANY.address)}<br/>GSTIN: ${esc(COMPANY.gstin)}<br/>${esc(COMPANY.support)}</div>
      </div>
      <div class="title">
        <h1>INVOICE</h1>
        <div class="muted">No. <strong>${esc(doc.number)}</strong><br/>Issued ${esc(new Date(doc.issuedAt).toLocaleString("en-IN"))}</div>
        <div class="badge">${esc(doc.status)}</div>
      </div>
    </div>

    <div class="grid">
      <div class="card">
        <h3>Billed To</h3>
        <div class="muted">${addr(doc.billingAddress)}</div>
      </div>
      <div class="card">
        <h3>Shipped To</h3>
        <div class="muted">${addr(doc.shippingAddress)}</div>
      </div>
      <div class="card">
        <h3>Order</h3>
        <div class="muted">
          ID: ${esc(doc.order.id)}<br/>
          Payment: ${esc(doc.order.paymentDetails.method)} (${esc(doc.order.paymentDetails.status)})<br/>
          ${doc.order.courier ? `Courier: ${esc(doc.order.courier)}<br/>` : ""}
          ${doc.order.trackingId ? `Tracking: ${esc(doc.order.trackingId)}` : ""}
        </div>
      </div>
    </div>

    <table>
      <thead>
        <tr><th>#</th><th>Item</th><th style="text-align:center">Qty</th><th style="text-align:right">Price</th><th style="text-align:right">Amount</th></tr>
      </thead>
      <tbody>${itemRows || `<tr><td colspan="5" style="text-align:center;color:#94a3b8">No line items</td></tr>`}</tbody>
    </table>

    <div class="totals">
      <div class="row"><span>Taxable Value</span><span>${inr(doc.taxBreakdown.taxableValue)}</span></div>
      <div class="row"><span>CGST</span><span>${inr(doc.taxBreakdown.cgst)}</span></div>
      <div class="row"><span>SGST</span><span>${inr(doc.taxBreakdown.sgst)}</span></div>
      <div class="row"><span>Total GST (${esc(doc.taxBreakdown.taxRate)}%)</span><span>${inr(doc.taxBreakdown.totalTax)}</span></div>
      ${doc.order.discountTotal ? `<div class="row"><span>Discount</span><span>− ${inr(doc.order.discountTotal)}</span></div>` : ""}
      <div class="row"><span>Delivery</span><span>${doc.order.deliveryCharge ? inr(doc.order.deliveryCharge) : "FREE"}</span></div>
      <div class="row grand"><span>Grand Total</span><span>${inr(doc.total)}</span></div>
    </div>

    <div class="codes">
      <div class="qr" title="Scan to verify">${esc(doc.qrPayload)}</div>
      <div>
        <div class="barcode"><div class="bars">*${esc(doc.barcode)}*</div></div>
        <div class="muted">${esc(doc.barcode)}</div>
      </div>
    </div>

    <div class="foot">
      <strong>${esc(COMPANY.returnPolicy)}</strong> &middot; ${esc(COMPANY.warranty)}<br/>
      Questions? Contact ${esc(COMPANY.support)}. This is a computer-generated invoice and needs no signature.<br/>
      Thank you for shopping with ${esc(COMPANY.name)}.
    </div>
  </div>
</body>
</html>`;
  }
}
