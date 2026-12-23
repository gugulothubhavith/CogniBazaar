import { randomBytes } from "node:crypto";
import { ForbiddenException, Injectable, Logger, NotFoundException } from "@nestjs/common";
import type { DocumentRecord, Shipment } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import { SettingsService } from "../settings/settings.service";
import { StorageService } from "../storage/storage.service";
import { DocType, type DocumentCompany, toDocumentCompany } from "./company";
import { PdfService, RenderData, RenderInput, RenderParty } from "./pdf.service";
import { SignService } from "./sign.service";

// Human-readable number prefixes per document type.
/**
 * Object-storage prefix for cached PDFs, carrying the renderer generation.
 *
 * Rendered documents are cached and re-served so a reprint is byte-identical to
 * what the customer first received — which matters for a signed tax document.
 * The flaw was that this made the cache permanent: once a document had been
 * downloaded once, no amount of fixing the renderer could ever reach it. Labels
 * and invoices issued before the layout was repaired kept printing with the
 * overlapping barcode caption and a `¹` where every rupee sign belonged.
 *
 * Encoding the generation in the key keeps both properties. Within a
 * generation, a document renders once and every reprint is the same bytes.
 * Bumping this constant is the explicit, reviewable act of saying "the previous
 * output was wrong" and re-rendering everything on next download.
 *
 * Bump this whenever a change to PdfService alters what a document looks like.
 *
 * v2 — embedded a Unicode typeface (the standard-14 fonts cannot encode ₹) and
 *      rebuilt the carrier-label geometry.
 *
 * Superseded objects are left in place; there is no delete path on the storage
 * service, and an orphaned PDF costs nothing next to a wrong one.
 */
const RENDER_GENERATION = "v2";
const PDF_PREFIX = `documents/${RENDER_GENERATION}`;

const PREFIX: Record<DocType, string> = {
  customer_invoice: "CB-INV",
  seller_invoice: "CB-SINV",
  package_invoice: "CB-PKG",
  packing_slip: "CB-PS",
  gst_invoice: "CB-GST",
  credit_note: "CB-CN",
  debit_note: "CB-DN",
  shipping_label: "CB-SHIP",
  awb_label: "CB-AWB",
  return_label: "CB-RET",
  refund_document: "CB-REF",
  warranty_certificate: "CB-WAR",
};

// Human title per document type.
const TITLE: Record<DocType, string> = {
  customer_invoice: "Tax Invoice",
  seller_invoice: "Seller Invoice",
  package_invoice: "Packing Invoice",
  packing_slip: "Packing Slip",
  gst_invoice: "GST Invoice",
  credit_note: "Credit Note",
  debit_note: "Debit Note",
  shipping_label: "Shipping Label",
  awb_label: "AWB Label",
  return_label: "Return Label",
  refund_document: "Refund Document",
  warranty_certificate: "Warranty Certificate",
};

// Minimal address snapshot stored in Shipment from/to JSON.
interface AddrSnap {
  name?: string;
  address?: string;
  phone?: string;
  gstin?: string;
  email?: string;
}

/** Where an order was actually sent, as frozen onto the order at checkout. */
interface ShipTo {
  name: string;
  phone: string;
  line: string;
  city: string;
  state: string | null;
  pincode: string;
}

@Injectable()
export class DocumentsService {
  private readonly log = new Logger("Documents");

  constructor(
    private readonly prisma: PrismaService,
    private readonly pdf: PdfService,
    private readonly sign: SignService,
    private readonly settings: SettingsService,
    private readonly storage: StorageService,
  ) {}

  /** The admin-configured company block, flattened for document rendering. */
  private async company(): Promise<DocumentCompany> {
    return toDocumentCompany(await this.settings.companyProfile());
  }

  // ── Admin list ──
  list(filters: { type?: string; take?: number }) {
    return this.prisma.documentRecord.findMany({
      where: filters.type ? { type: filters.type } : undefined,
      orderBy: { issuedAt: "desc" },
      take: filters.take ?? 100,
    });
  }

  /**
   * Document types a customer may ever see.
   *
   * Shipping, AWB and return labels are operational documents for the seller and
   * the courier: they carry the pickup address, routing codes and warehouse
   * identifiers, and a customer has no use for them. Excluded outright.
   */
  private static readonly CUSTOMER_VISIBLE_TYPES: DocType[] = [
    "customer_invoice",
    "gst_invoice",
    "credit_note",
    "debit_note",
    "refund_document",
    "warranty_certificate",
  ];

  /** Types released only once the order has actually been delivered. */
  private static readonly DELIVERED_ONLY_TYPES: DocType[] = ["customer_invoice", "gst_invoice"];

  /**
   * Records a customer may see in My Orders.
   *
   * Filtered here rather than in the UI so the rule cannot be bypassed by
   * calling the endpoint directly. An invoice is withheld until the order is
   * delivered — until then it is not yet a record of a completed supply, and
   * surfacing one for a cancelled or in-transit order invites confusion and
   * refund disputes.
   */
  async listForUser(userId: string) {
    const records = await this.prisma.documentRecord.findMany({
      where: { userId, type: { in: DocumentsService.CUSTOMER_VISIBLE_TYPES } },
      orderBy: { issuedAt: "desc" },
    });

    const gatedIds = records
      .filter((r) => DocumentsService.DELIVERED_ONLY_TYPES.includes(r.type as DocType))
      .map((r) => r.orderId)
      .filter((id): id is string => !!id);
    if (gatedIds.length === 0) return records;

    const delivered = await this.prisma.order.findMany({
      where: { id: { in: gatedIds }, status: "delivered" },
      select: { id: true },
    });
    const deliveredIds = new Set(delivered.map((o) => o.id));

    return records.filter((r) => {
      if (!DocumentsService.DELIVERED_ONLY_TYPES.includes(r.type as DocType)) return true;
      return !!r.orderId && deliveredIds.has(r.orderId);
    });
  }

  /**
   * Where an order was sent.
   *
   * Reads the snapshot frozen onto the order at checkout, not the customer's
   * current address book: a shopper who moves house must not retroactively
   * change the destination printed on every invoice they have ever received.
   * Orders placed before the snapshot column existed fall back to the current
   * default address, which is the best available answer for them.
   */
  private async shipTo(order: {
    userId: string;
    shipToJson?: string | null;
  }): Promise<ShipTo | null> {
    if (order.shipToJson) {
      try {
        const s = JSON.parse(order.shipToJson) as Partial<ShipTo>;
        if (s.name || s.line) {
          return {
            name: s.name ?? "",
            phone: s.phone ?? "",
            line: s.line ?? "",
            city: s.city ?? "",
            state: s.state ?? null,
            pincode: s.pincode ?? "",
          };
        }
      } catch {
        // Corrupt snapshot — fall through rather than lose the address entirely.
      }
    }
    const a = await this.prisma.address.findFirst({
      where: { userId: order.userId },
      orderBy: { isDefault: "desc" },
    });
    return a
      ? {
          name: a.name,
          phone: a.phone,
          line: a.line,
          city: a.city,
          state: a.state ?? null,
          pincode: a.pincode,
        }
      : null;
  }

  // ── Find-or-create a Shipment for an order ──
  async ensureShipment(orderId: string): Promise<Shipment> {
    const existing = await this.prisma.shipment.findUnique({ where: { orderId } });
    if (existing) return existing;

    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: { items: true },
    });
    if (!order) throw new NotFoundException("Order not found");

    const [seller, address] = await Promise.all([
      order.sellerId ? this.prisma.seller.findUnique({ where: { id: order.sellerId } }) : null,
      this.shipTo(order),
    ]);
    const customer = await this.prisma.user.findUnique({ where: { id: order.userId } });
    const company = await this.company();

    // Weight = sum of item product weights (fallback 500g each).
    const products = await this.prisma.product.findMany({
      where: { id: { in: order.items.map((i) => i.productId) } },
      select: { id: true, weightGrams: true },
    });
    const weightById = new Map(products.map((p) => [p.id, p.weightGrams ?? 500]));
    const weight =
      order.items.reduce((s, it) => s + (weightById.get(it.productId) ?? 500) * it.qty, 0) || 500;

    // AWB = CBAWB + zero-padded sequence to 7 digits.
    const count = await this.prisma.shipment.count();
    const awbNumber = "CBAWB" + String(count + 1).padStart(7, "0");
    const trackingNo = "CT" + randomBytes(5).toString("hex").toUpperCase();

    const from: AddrSnap = seller
      ? {
          name: seller.name,
          address:
            [seller.addressLine, seller.city, seller.state, seller.pincode]
              .filter(Boolean)
              .join(", ") || company.address,
          phone: seller.phone ?? company.customerCare,
          gstin: seller.gstin ?? undefined,
        }
      : {
          name: company.name,
          address: company.address,
          phone: company.customerCare,
          gstin: company.gstin,
        };

    const to: AddrSnap = address
      ? {
          name: address.name,
          address: [address.line, address.city, address.state, address.pincode]
            .filter(Boolean)
            .join(", "),
          phone: address.phone,
        }
      : { name: customer?.name ?? "Customer", address: "—", phone: customer?.phone ?? "—" };

    return this.prisma.shipment.create({
      data: {
        awbNumber,
        orderId,
        sellerId: order.sellerId ?? undefined,
        trackingNo,
        fromJson: JSON.stringify(from),
        toJson: JSON.stringify(to),
        weightGrams: weight,
      },
    });
  }

  // ── Issue a document (idempotent per type+orderId) ──
  async issue(
    type: DocType,
    opts: { orderId?: string; shipmentId?: string; extra?: Record<string, unknown> },
  ): Promise<DocumentRecord> {
    if (opts.orderId) {
      const dup = await this.prisma.documentRecord.findFirst({
        where: { type, orderId: opts.orderId },
      });
      if (dup) return dup;
    }

    // Gather entities.
    const order = opts.orderId
      ? await this.prisma.order.findUnique({
          where: { id: opts.orderId },
          include: { items: true },
        })
      : null;
    if (opts.orderId && !order) throw new NotFoundException("Order not found");

    const invoice = order
      ? await this.prisma.invoice.findUnique({ where: { orderId: order.id } })
      : null;
    const seller = order?.sellerId
      ? await this.prisma.seller.findUnique({ where: { id: order.sellerId } })
      : null;
    const customer = order
      ? await this.prisma.user.findUnique({ where: { id: order.userId } })
      : null;
    const address = order ? await this.shipTo(order) : null;

    let shipment: Shipment | null = null;
    if (opts.shipmentId)
      shipment = await this.prisma.shipment.findUnique({ where: { id: opts.shipmentId } });
    else if (order && this.needsShipment(type)) shipment = await this.ensureShipment(order.id);

    // The profile is snapshotted into the payload so a reprint years later shows
    // the details that were in force at issue time, not today's.
    const company = await this.company();

    // HSN/SAC is a property of the product, not the order line, so it is looked
    // up once per issue rather than denormalised onto every OrderItem.
    const productIds = (order?.items ?? []).map((i) => i.productId);
    const hsnRows = productIds.length
      ? await this.prisma.product.findMany({
          where: { id: { in: productIds } },
          select: { id: true, hsnCode: true },
        })
      : [];
    const hsnByProduct = new Map(
      hsnRows.filter((p) => !!p.hsnCode).map((p) => [p.id, p.hsnCode as string]),
    );

    const data = this.buildPayload(type, {
      order,
      invoice,
      shipment,
      seller,
      customer,
      address,
      company,
      hsnByProduct,
      extra: opts.extra,
    });

    // Sign the canonical payload.
    const verifyHash = this.sign.verifyHash(data);
    const signature = this.sign.sign(data);

    // Generate a globally-sequenced human number.
    const globalCount = await this.prisma.documentRecord.count();
    const number = `${PREFIX[type]}-2026-${String(globalCount + 1).padStart(6, "0")}`;

    return this.prisma.documentRecord.create({
      data: {
        number,
        type,
        orderId: order?.id ?? undefined,
        shipmentId: shipment?.id ?? undefined,
        userId: order?.userId ?? undefined,
        sellerId: order?.sellerId ?? undefined,
        title: TITLE[type],
        payload: JSON.stringify(data),
        verifyHash,
        signature,
        status: "issued",
      },
    });
  }

  // ── Build the canonical render/verify payload ──
  private buildPayload(
    type: DocType,
    ctx: {
      order:
        | ({
            items: { title: string; price: number; qty: number; productId: string }[];
          } & Record<string, unknown>)
        | null;
      invoice: {
        subtotal: number;
        cgst: number;
        sgst: number;
        igst: number;
        total: number;
        taxRate: number;
      } | null;
      shipment: Shipment | null;
      seller: Record<string, unknown> | null;
      customer: { name?: string; email?: string; phone?: string | null } | null;
      address: {
        name?: string;
        line?: string;
        city?: string;
        state?: string | null;
        pincode?: string;
        phone?: string;
      } | null;
      company: DocumentCompany;
      /** productId → HSN/SAC code, for products that declare one. */
      hsnByProduct: Map<string, string>;
      extra?: Record<string, unknown>;
    },
  ): RenderData {
    const { order, invoice, shipment, seller, customer, address, company, hsnByProduct, extra } =
      ctx;

    const lineItems = (order?.items ?? []).map((it) => ({
      title: it.title,
      qty: it.qty,
      price: it.price,
      lineTotal: it.price * it.qty,
      hsn: hsnByProduct.get(it.productId) ?? undefined,
    }));

    // ── GST split ──
    // Intra-state supply (buyer in the seller's place-of-supply state) is taxed
    // CGST + SGST; inter-state is taxed IGST at the full rate. Getting this
    // wrong is a filing error, so the decision is explicit rather than the
    // previous unconditional 50/50 CGST/SGST split.
    const gross = invoice?.total ?? Number(order?.total ?? 0);
    const rate = invoice?.taxRate ?? company.defaultTaxRatePct ?? 18;
    let taxable: number;
    let cgst: number;
    let sgst: number;
    let igst: number;

    if (invoice) {
      // Reproduce exactly what was issued — never recompute a historic invoice.
      taxable = invoice.subtotal;
      cgst = invoice.cgst;
      sgst = invoice.sgst;
      igst = invoice.igst ?? 0;
    } else {
      taxable = Math.round(gross / (1 + rate / 100));
      const tax = gross - taxable;
      if (this.isInterState(company.placeOfSupplyState, address?.state)) {
        igst = tax;
        cgst = 0;
        sgst = 0;
      } else {
        igst = 0;
        // Split so the halves always sum back to `tax` exactly — a naive
        // round-half on both sides can be a rupee out.
        cgst = Math.floor(tax / 2);
        sgst = tax - cgst;
      }
    }

    const companyParty: RenderParty = {
      name: company.name,
      address: company.address,
      gstin: company.gstin,
    };
    const sellerParty: RenderParty = seller
      ? {
          name: String(seller.name ?? company.name),
          address:
            [seller.addressLine, seller.city, seller.state, seller.pincode]
              .filter(Boolean)
              .join(", ") || company.address,
          gstin: (seller.gstin as string | undefined) ?? undefined,
          phone: (seller.phone as string | undefined) ?? undefined,
        }
      : companyParty;
    const customerParty: RenderParty = {
      name: address?.name ?? customer?.name ?? "Customer",
      address: address
        ? [address.line, address.city, address.pincode].filter(Boolean).join(", ")
        : undefined,
      phone: address?.phone ?? customer?.phone ?? undefined,
      email: customer?.email ?? undefined,
    };

    const shipBlock = shipment ? this.shipmentBlock(shipment) : undefined;

    const data: RenderData = {
      title: TITLE[type],
      number: "PENDING", // overwritten by caller-side record; render uses verifyUrl
      issuedAt: new Date(),
      company,
      parties: { company: companyParty, seller: sellerParty, customer: customerParty },
      lineItems,
      tax: { taxable, cgst, sgst, igst, rate, total: gross },
      totals: { grand: gross },
      placeOfSupply: address?.state || company.placeOfSupplyState || undefined,
      // The marketplace supplies on its own account, so tax is collected by the
      // supplier. Reverse charge would only apply to specific notified supplies.
      reverseCharge: false,
      shipment: shipBlock,
      verifyUrl: "", // filled in pdf()
      verifyHash: "", // filled after signing in pdf()
      signature: "",
      barcodeText: "",
      // Undefined (not []) so the renderer falls back to building notes from the
      // company block, skipping whichever fields the administrator left blank.
      footerNotes: undefined,
    };

    // Type-specific extras.
    if (type === "credit_note" || type === "debit_note" || type === "refund_document") {
      data.reason = (extra?.reason as string | undefined) ?? "Adjustment";
      data.amount = (extra?.amount as number | undefined) ?? gross;
      data.originalNumber = (extra?.originalNumber as string | undefined) ?? undefined;
    }
    if (type === "warranty_certificate") {
      data.productName =
        (extra?.productName as string | undefined) ?? lineItems[0]?.title ?? "Product";
      data.serialRef =
        (extra?.serialRef as string | undefined) ?? (order?.id as string | undefined);
      data.warrantyPeriod =
        (extra?.warrantyPeriod as string | undefined) ?? "12 months manufacturer warranty";
    }
    return data;
  }

  // Convert a Shipment row into the render shipment block.
  private shipmentBlock(s: Shipment) {
    const from = this.parseAddr(s.fromJson);
    const to = this.parseAddr(s.toJson);
    return {
      awb: s.awbNumber,
      courier: s.courier,
      from,
      to,
      weightGrams: s.weightGrams,
      dims: `${s.lengthCm}×${s.widthCm}×${s.heightCm} cm`,
      packageType: s.packageType,
      zone: s.deliveryZone,
      hub: s.hub,
      warehouse: s.warehouseId,
      barcodeText: s.awbNumber,
    };
  }

  private parseAddr(json: string): RenderParty {
    try {
      const o = JSON.parse(json) as AddrSnap;
      return { name: o.name, address: o.address, phone: o.phone, gstin: o.gstin, email: o.email };
    } catch {
      return {};
    }
  }

  /**
   * True when the supply crosses a state border and must be taxed IGST.
   *
   * Returns false whenever either side is unknown: an address predating the
   * `state` column, or a seller who has not set a place of supply. Defaulting to
   * an intra-state split keeps behaviour identical to before this logic existed
   * rather than silently reclassifying every historic order as inter-state.
   */
  private isInterState(placeOfSupply: string, buyerState?: string | null): boolean {
    const seller = placeOfSupply.trim().toLowerCase();
    const buyer = (buyerState ?? "").trim().toLowerCase();
    if (!seller || !buyer) return false;
    return seller !== buyer;
  }

  private needsShipment(type: DocType): boolean {
    return (
      type === "shipping_label" ||
      type === "awb_label" ||
      type === "return_label" ||
      type === "package_invoice"
    );
  }

  // ── Render a stored record to PDF (with authorization) ──
  async renderPdf(
    id: string,
    actor?: { sub: string; role: string },
  ): Promise<{ buffer: Buffer; filename: string }> {
    const record = await this.prisma.documentRecord.findUnique({ where: { id } });
    if (!record) throw new NotFoundException("Document not found");

    // Authorize: admin OR the customer the doc concerns OR the owning seller's user.
    if (actor && actor.role !== "admin") {
      const ownsAsCustomer = record.userId && record.userId === actor.sub;
      let ownsAsSeller = false;
      if (!ownsAsCustomer && record.sellerId) {
        const seller = await this.prisma.seller.findUnique({ where: { id: record.sellerId } });
        ownsAsSeller = !!seller && seller.userId === actor.sub;
      }
      if (!ownsAsCustomer && !ownsAsSeller) throw new ForbiddenException("Not allowed");

      // A customer (as opposed to the owning seller) is additionally subject to
      // the same visibility rules as the list. Without this the list filter is
      // decorative — the document id is in the API response and could simply be
      // requested directly.
      if (ownsAsCustomer && !ownsAsSeller) {
        await this.assertCustomerMaySee(record.type as DocType, record.orderId);
      }
    }

    const data = JSON.parse(record.payload) as RenderData;
    const verifyUrl = `${process.env.PUBLIC_WEB_URL ?? "http://localhost:3000"}/verify/${record.verifyHash}`;
    // Re-hydrate render-only fields from the persisted record.
    data.number = record.number;
    data.issuedAt = record.issuedAt;
    data.verifyUrl = verifyUrl;
    data.verifyHash = record.verifyHash;
    data.signature = record.signature;
    data.barcodeText = data.shipment?.barcodeText ?? record.number;

    const filename = `${record.number}.pdf`;

    // Serve the stored copy when one exists *for the current renderer
    // generation*. Beyond saving a PDFKit run on every download, this guarantees
    // a reprint is byte-identical to what the customer first received — a
    // re-render would otherwise silently pick up any later change to the
    // renderer, which is not acceptable for a signed tax document.
    //
    // A key from an older generation is deliberately ignored: see
    // RENDER_GENERATION for why a permanent cache was the wrong trade.
    if (record.pdfKey?.startsWith(`${PDF_PREFIX}/`)) {
      const cached = await this.storage.get(record.pdfKey);
      if (cached) return { buffer: cached, filename };
    }

    const input: RenderInput = {
      type: record.type as DocType,
      record: { type: record.type as DocType, number: record.number, status: record.status },
      data,
    };
    const buffer = await this.pdf.render(input);

    // Persist for next time. Best-effort: a storage outage must not stop the
    // customer downloading the invoice they are entitled to right now.
    try {
      const stored = await this.storage.put(PDF_PREFIX, buffer, {
        mime: "application/pdf",
        extension: "pdf",
      });
      await this.prisma.documentRecord.update({
        where: { id: record.id },
        data: { pdfKey: stored.key },
      });
    } catch (err) {
      this.log.warn(`could not cache ${record.number}: ${(err as Error).message}`);
    }

    return { buffer, filename };
  }

  /** Throw unless a customer is permitted to download this document type yet. */
  private async assertCustomerMaySee(type: DocType, orderId: string | null): Promise<void> {
    if (!DocumentsService.CUSTOMER_VISIBLE_TYPES.includes(type)) {
      throw new ForbiddenException("This document is not available to customers.");
    }
    if (!DocumentsService.DELIVERED_ONLY_TYPES.includes(type)) return;

    const order = orderId
      ? await this.prisma.order.findUnique({ where: { id: orderId }, select: { status: true } })
      : null;
    if (order?.status !== "delivered") {
      throw new ForbiddenException("Your invoice becomes available once the order is delivered.");
    }
  }

  // ── Public verification (safe view only) ──
  async verify(hash: string) {
    const record = await this.prisma.documentRecord.findUnique({ where: { verifyHash: hash } });
    if (!record) return { valid: false as const };

    let signatureValid = false;
    let payload: RenderData | null = null;
    try {
      payload = JSON.parse(record.payload) as RenderData;
      signatureValid = this.sign.verify(payload, record.signature);
    } catch {
      signatureValid = false;
    }

    const order = record.orderId
      ? await this.prisma.order.findUnique({
          where: { id: record.orderId },
          select: { id: true, status: true },
        })
      : null;

    const customerName = payload?.parties?.customer?.name ?? "";
    const sellerName = payload?.parties?.seller?.name ?? null;

    return {
      valid: true as const,
      type: record.type,
      number: record.number,
      issuedAt: record.issuedAt,
      status: record.status,
      signatureValid,
      order: order ? { id: order.id, status: order.status } : null,
      seller: sellerName,
      customer: this.maskName(customerName),
      total: payload?.tax?.total ?? null,
      verifiedAt: new Date(),
    };
  }

  // First name + last initial; never leak the full name.
  private maskName(name: string): string {
    const parts = name.trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return "—";
    if (parts.length === 1) return parts[0];
    return `${parts[0]} ${parts[parts.length - 1][0]}.`;
  }

  // ── Convenience: generate the standard doc set for an order ──
  async generateForOrder(orderId: string): Promise<DocumentRecord[]> {
    await this.ensureShipment(orderId);
    const out: DocumentRecord[] = [];
    out.push(await this.issue("customer_invoice", { orderId }));
    out.push(await this.issue("awb_label", { orderId }));
    out.push(await this.issue("package_invoice", { orderId }));
    return out;
  }
}
