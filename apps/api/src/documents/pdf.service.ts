import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { Injectable, Logger } from "@nestjs/common";
import bwipjs from "bwip-js";
import PDFDocument from "pdfkit";
import * as QRCode from "qrcode";
import { DocType, type DocumentCompany, FALLBACK_COMPANY } from "./company";

/** A rendered barcode with the pixel dimensions needed to scale it correctly. */
interface Barcode {
  png: Buffer;
  width: number;
  height: number;
}

export interface RenderParty {
  name?: string;
  address?: string;
  gstin?: string;
  phone?: string;
  email?: string;
}
export interface RenderLineItem {
  title: string;
  qty: number;
  price: number;
  lineTotal: number;
  /** HSN (goods) or SAC (services) code, printed per line on a tax invoice. */
  hsn?: string;
}
export interface RenderTax {
  taxable: number;
  cgst: number;
  sgst: number;
  igst: number;
  rate: number;
  total: number;
}
export interface RenderShipment {
  awb?: string;
  courier?: string;
  from?: RenderParty;
  to?: RenderParty;
  weightGrams?: number;
  dims?: string;
  packageType?: string;
  zone?: string;
  hub?: string;
  warehouse?: string;
  barcodeText?: string;
}
export interface RenderRecord {
  type: DocType;
  number: string;
  status?: string;
}
export interface RenderData {
  title: string;
  number: string;
  issuedAt: Date | string;
  /** Admin-editable company block; omitted on documents issued before the registry existed. */
  company?: DocumentCompany;
  parties?: { company?: RenderParty; seller?: RenderParty; customer?: RenderParty };
  lineItems?: RenderLineItem[];
  tax?: RenderTax;
  totals?: { grand?: number };
  shipment?: RenderShipment;
  /** Seller's state of supply, declared on a GST tax invoice. */
  placeOfSupply?: string;
  /** True when the recipient accounts for the tax instead of the supplier. */
  reverseCharge?: boolean;
  reason?: string;
  amount?: number;
  originalNumber?: string;
  productName?: string;
  serialRef?: string;
  warrantyPeriod?: string;
  verifyUrl: string;
  verifyHash: string;
  signature: string;
  barcodeText: string;
  footerNotes?: string[];
}
export interface RenderInput {
  type: DocType;
  record: RenderRecord;
  data: RenderData;
}
type Doc = PDFKit.PDFDocument;

// ── Premium palette ──
const NAVY = "#0f172a";
const NAVY_LIGHT = "#1e293b";
const ACCENT = "#4f46e5";
const ACCENT_LIGHT = "#eef2ff";
const ACCENT_MID = "#a5b4fc";
const GOLD = "#f59e0b";
const SLATE = "#334155";
const MUTED = "#64748b";
const LINE = "#e2e8f0";
const WHITE = "#ffffff";
const BG_ODD = "#f8fafc";
const BG_CARD = "#f1f5f9";
const RED = "#ef4444";

/**
 * Document typeface.
 *
 * PDFKit's built-in Helvetica is one of the standard-14 fonts, which are locked
 * to WinAnsiEncoding — a 256-glyph set that has no rupee sign. Every amount on
 * every tax invoice printed as "¹ 67,150", and `·`, `→`, `●`, `◆` and `★` came
 * out as `%Ï`, `!'` and `%Æ`. Those characters are not decoration: ₹ is the
 * currency the document is denominated in.
 *
 * DejaVu Sans Condensed is embedded instead. It carries all of them, and its
 * advance widths land within half a percent of Helvetica's, so the column
 * geometry tuned against the old metrics still holds.
 */
const FONT_DIR = resolve(require.resolve("dejavu-fonts-ttf/package.json"), "..", "ttf");
const FB = "CB-Bold";
const FR = "CB-Regular";
const FONT_FILES: Record<string, string> = {
  [FR]: resolve(FONT_DIR, "DejaVuSansCondensed.ttf"),
  [FB]: resolve(FONT_DIR, "DejaVuSansCondensed-Bold.ttf"),
};

/**
 * Typographic scale, in points.
 *
 * The renderer previously ran on ad-hoc sizes down to 5pt — 43 of its 57 size
 * calls were 8pt or smaller. At those sizes an A4 document is unreadable in
 * print and looks broken on screen, which is what "no proper layout" amounts
 * to. These are the sizes marketplace tax invoices actually use: nothing below
 * 7pt, body copy at 9, and a clear step between each level.
 */
const TYPE = {
  /** Document title in the badge. */
  title: 13,
  /** Section headings ("Sold by", "Bill to"). */
  section: 8.5,
  /** Table headers. */
  th: 8.5,
  /** Table cells and party details. */
  body: 9,
  /** Secondary lines under a heading. */
  small: 8,
  /** Legal fine print — the floor. */
  fine: 7,
  /** Grand total. */
  total: 13,
} as const;

/** Drawn size of the logo, in points, and how many pixels to rasterise per point. */
const LOGO_BOX = { w: 132, h: 32 } as const;
const LOGO_SCALE = 4;

@Injectable()
export class PdfService {
  private readonly log = new Logger("Pdf");
  /** Bundled fallback mark, rasterised once at boot. */
  private readonly bundledLogo: Promise<Buffer | null>;
  /** Admin-uploaded logos, keyed by URL, fetched once each. */
  private readonly remoteLogos = new Map<string, Promise<Buffer | null>>();

  constructor() {
    this.bundledLogo = this.loadBundledLogo();
  }

  /**
   * The logo to print, preferring the one an administrator configured.
   *
   * `company_brand.logoFullUrl` wins when set and reachable; otherwise the mark
   * bundled in packages/brand is used, and failing that the renderer falls back
   * to setting the brand name as text.
   */
  private async resolveLogo(company: DocumentCompany): Promise<Buffer | null> {
    const url = company.logoUrl?.trim();
    if (url) {
      const fetched = await this.fetchLogo(url);
      if (fetched) return fetched;
    }
    return this.bundledLogo;
  }

  /** Download and rasterise an admin-configured logo, cached per URL. */
  private fetchLogo(url: string): Promise<Buffer | null> {
    const cached = this.remoteLogos.get(url);
    if (cached) return cached;

    const task = (async (): Promise<Buffer | null> => {
      try {
        const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
        if (!res.ok) {
          this.log.warn(`logo ${url} returned ${res.status} — using the bundled mark`);
          return null;
        }
        const raw = Buffer.from(await res.arrayBuffer());
        return (await this.rasterise(raw)) ?? raw;
      } catch (err) {
        this.log.warn(`could not fetch logo ${url}: ${(err as Error).message}`);
        return null;
      }
    })();
    this.remoteLogos.set(url, task);
    return task;
  }

  private async loadBundledLogo(): Promise<Buffer | null> {
    const paths = [
      resolve(__dirname, "../../../packages/brand/logo-full.svg"),
      resolve(process.cwd(), "packages/brand/logo-full.svg"),
      resolve(process.cwd(), "../../packages/brand/logo-full.svg"),
    ];
    for (const p of paths) {
      try {
        const svg = readFileSync(p);
        const png = await this.rasterise(svg);
        if (png) return png;
      } catch {
        // Try the next candidate path.
      }
    }
    this.log.warn(
      "no bundled brand logo found — documents will print the brand name as text. " +
        "Set a logo URL under Company & Legal Identity to override.",
    );
    return null;
  }

  /**
   * Rasterise an image to a PDF-embeddable PNG using sharp.
   *
   * **Resolution matters here.** A PDF point is 1/72 inch, so a bitmap drawn
   * into a 130pt-wide box at 130px is being printed at 72 DPI — which is why
   * the logo looked soft on screen and worse on paper. Rasterising at
   * `LOGO_SCALE`× the drawn size puts it near 300 DPI, the floor for print.
   *
   * sharp is an optional dependency: it ships prebuilt binaries that fail to
   * install on some platforms, and a document renderer must not be one of them.
   * A failure is logged once and downgrades the logo, never the document.
   */
  private async rasterise(input: Buffer): Promise<Buffer | null> {
    try {
      const { default: sharp } = (await import("sharp")) as unknown as {
        default: typeof import("sharp");
      };
      return await sharp(input)
        .resize(LOGO_BOX.w * LOGO_SCALE, LOGO_BOX.h * LOGO_SCALE, {
          fit: "contain",
          // Transparent, so the mark sits on the document's own background
          // instead of carrying a white card around with it.
          background: { r: 0, g: 0, b: 0, alpha: 0 },
        })
        .png()
        .toBuffer();
    } catch (err) {
      if (!this.sharpWarned) {
        this.sharpWarned = true;
        this.log.warn(
          `image rasterisation unavailable (${(err as Error).message}) — ` +
            "install the optional `sharp` dependency to print logos on documents",
        );
      }
      return null;
    }
  }

  private sharpWarned = false;
  private fontWarned = false;

  /**
   * Bind the embedded faces to the names the renderer draws with.
   *
   * Read once per document and cached by PDFKit thereafter. If the files are
   * somehow missing we fall back to the standard-14 metrics rather than failing
   * the render — a document with a mis-encoded rupee sign is still worth more to
   * the person waiting for it than an exception, but it is logged loudly.
   */
  private registerFonts(doc: PDFKit.PDFDocument): void {
    try {
      for (const [name, file] of Object.entries(FONT_FILES)) doc.registerFont(name, file);
    } catch (err) {
      if (!this.fontWarned) {
        this.fontWarned = true;
        this.log.error(
          `could not embed the document typeface (${(err as Error).message}) — ` +
            "falling back to Helvetica, which cannot render the rupee sign",
        );
      }
      doc.registerFont(FR, "Helvetica");
      doc.registerFont(FB, "Helvetica-Bold");
    }
  }

  async render(input: RenderInput): Promise<Buffer> {
    // Labels print on a 4x6in thermal stock; everything else on A4.
    const isLabel = /label/.test(input.type);
    const doc = new PDFDocument({
      size: isLabel ? [288, 432] : "A4", // 4x6in at 72dpi
      margin: isLabel ? 12 : 28,
      // Required so fixed-position blocks can be stamped onto pages the body
      // added after they would otherwise have been drawn.
      bufferPages: true,
    });
    this.registerFonts(doc);
    const chunks: Buffer[] = [];
    doc.on("data", (c) => chunks.push(c));
    const done = new Promise<Buffer>((res) => doc.on("end", () => res(Buffer.concat(chunks))));

    const { data } = input;
    // Prefer the administrator's configured logo, falling back to the bundled mark.
    const logo = await this.resolveLogo(this.co(data));
    // Labels carry two barcodes: the AWB the courier scans, and the order
    // reference the warehouse scans to reconcile the parcel. A single barcode
    // forces one of the two to be keyed in by hand.
    const [qrImg, bar, refBar] = await Promise.all([
      this.qr(data.verifyUrl),
      this.barcode(data.barcodeText || data.number),
      /label/.test(input.type) && data.number !== data.barcodeText
        ? this.barcode(data.number)
        : Promise.resolve(null),
    ]);

    // Order matters: `package_invoice` and `packing_slip` are warehouse pick
    // lists, not invoices, so they must be matched before the /invoice/ test.
    const kind =
      input.type === "packing_slip" || input.type === "package_invoice"
        ? "pack"
        : /label/.test(input.type)
          ? "lbl"
          : /invoice/.test(input.type)
            ? "inv"
            : /note/.test(input.type)
              ? "note"
              : input.type === "warranty_certificate"
                ? "warranty"
                : "inv";

    // ── Draw everything ──
    // A label draws its own full-width carrier header inside labelBody; the A4
    // brand bar is sized for a 595pt page and would overlap it on 288pt stock.
    if (kind !== "lbl") {
      this.topLine(doc);
      this.brandBar(doc, data, logo, false);
    }

    if (kind === "inv") this.invoiceBody(doc, data);
    else if (kind === "pack") this.packingSlipBody(doc, data, bar);
    // The label draws the logo itself: its 30pt identity band replaces the A4
    // brand bar, which is sized for a 595pt page.
    else if (kind === "lbl") this.labelBody(doc, input.type, data, bar, refBar, logo);
    else if (kind === "note") this.noteBody(doc, data);
    else if (kind === "warranty") this.warrantyBody(doc, data);
    else this.invoiceBody(doc, data);

    // The verification block, seal and footer sit at fixed offsets from the
    // bottom, so they must be stamped onto every page after the body is laid
    // out — the body may have added pages. `bufferPages` keeps them addressable.
    const range = doc.bufferedPageRange();
    for (let i = range.start; i < range.start + range.count; i++) {
      doc.switchToPage(i);
      const isLast = i === range.start + range.count - 1;
      if (kind !== "lbl" && isLast) {
        // Signing artefacts belong once, on the final page — repeating a
        // signature and seal on every sheet would misrepresent the document.
        this.verifyBlock(doc, data, qrImg);
        this.signatureSeal(doc, data);
      }
      // A carrier label carries no policy footer — the 4x6 stock has no room,
      // and return/warranty wording is meaningless to a sorting facility.
      if (kind !== "lbl") this.pageFoot(doc, data);
      if (range.count > 1) this.pageNumber(doc, i - range.start + 1, range.count);
    }

    doc.end();
    return done;
  }

  /** "Page N of M", bottom-right, only on multi-page documents. */
  private pageNumber(d: Doc, page: number, total: number): void {
    d.fontSize(TYPE.fine)
      .font(FR)
      .fillColor(MUTED)
      .text(`Page ${page} of ${total}`, d.page.width - 108, d.page.height - 38, {
        width: 80,
        align: "right",
      });
  }

  // ── Tiny helpers ──
  private pw(d: Doc) {
    return d.page.width - 56;
  }

  /**
   * The company block for this document. Documents persist the profile that was
   * in force when they were issued, so reprinting an old invoice reproduces the
   * details the customer originally received rather than today's.
   */
  private co(data: RenderData): DocumentCompany {
    return data.company ?? FALLBACK_COMPANY;
  }

  private async qr(t: string): Promise<Buffer | null> {
    try {
      return await QRCode.toBuffer(t, {
        width: 160,
        margin: 1,
        color: { dark: NAVY, light: WHITE },
      });
    } catch {
      return null;
    }
  }
  /**
   * A Code 128 barcode plus its own pixel dimensions.
   *
   * The aspect ratio is what the caller actually needs. Labels used to draw the
   * barcode at full column width and then advance the cursor by a hardcoded
   * 52pt; the rendered image is taller than that, so the "AWB / TRACKING"
   * caption printed on top of the bars. Returning the size lets the caller
   * reserve the height the image will genuinely occupy.
   */
  private async barcode(t: string): Promise<Barcode | null> {
    try {
      const png = await bwipjs.toBuffer({
        bcid: "code128",
        text: t,
        scale: 2,
        height: 10,
        includetext: true,
        textxalign: "center",
      });
      return { png, ...this.pngSize(png) };
    } catch {
      return null;
    }
  }

  /** Width and height from a PNG's IHDR chunk — always at bytes 16..24. */
  private pngSize(png: Buffer): { width: number; height: number } {
    if (png.length < 24) return { width: 1, height: 1 };
    return { width: png.readUInt32BE(16) || 1, height: png.readUInt32BE(20) || 1 };
  }

  // ═══════════════════════════════════════════════════════════════════════
  //  TOP DECORATIVE STRIPE
  // ═══════════════════════════════════════════════════════════════════════
  private topLine(d: Doc): void {
    d.save();
    d.rect(0, 0, d.page.width, 4.5).fill(NAVY);
    // Gold accent streak
    d.rect(0, 4.5, d.page.width * 0.5, 1.5).fill(GOLD);
    d.restore();
  }

  // ═══════════════════════════════════════════════════════════════════════
  //  BRAND BAR — logo left, document badge right
  // ═══════════════════════════════════════════════════════════════════════
  private brandBar(d: Doc, data: RenderData, logo: Buffer | null, compact: boolean): void {
    const M = 28; // page margin
    const barH = compact ? 58 : 66;
    const top = 12;

    // White background behind brand zone
    d.save();
    d.rect(0, top, d.page.width, barH).fill(WHITE);
    d.restore();

    const c = this.co(data);

    // ── Left: the mark, or the brand name set large when there is none ──
    if (logo) {
      try {
        // `fit` preserves the mark's aspect ratio inside the box; passing both
        // width and height would stretch a logo whose proportions differ.
        d.image(logo, M, top + 4, { fit: [LOGO_BOX.w, LOGO_BOX.h] });
      } catch {
        d.font(FB)
          .fontSize(19)
          .fillColor(NAVY)
          .text(c.brand, M, top + 8);
      }
    } else {
      d.font(FB)
        .fontSize(19)
        .fillColor(NAVY)
        .text(c.brand, M, top + 8);
    }

    // Legal entity + GSTIN beneath the mark. Each part is dropped when the
    // administrator has not set it, so a partial profile prints short rather
    // than printing separators around empty values.
    let sy = top + LOGO_BOX.h + 8;
    if (c.name) {
      d.font(FB).fontSize(TYPE.small).fillColor(SLATE).text(c.name, M, sy, { width: 300 });
      sy += 10;
    }
    if (c.gstin) {
      d.font(FR)
        .fontSize(TYPE.fine)
        .fillColor(MUTED)
        .text(`GSTIN ${c.gstin}`, M, sy, { width: 300 });
    }

    // ── Right: document type + number ──
    const bw = 186;
    const bh = compact ? 38 : 44;
    const rx = d.page.width - M - bw;
    const by = top + 2;

    d.save();
    d.roundedRect(rx, by, bw, bh, 5).fill(ACCENT_LIGHT);
    d.rect(rx, by, 3.5, bh).fill(ACCENT); // left accent rule
    d.restore();

    d.fillColor(NAVY).fontSize(TYPE.title).font(FB);
    d.text((data.title || "DOCUMENT").toUpperCase(), rx + 10, by + 8, {
      width: bw - 20,
      align: "center",
    });
    d.fillColor(SLATE).fontSize(TYPE.small).font(FR);
    d.text(data.number, rx + 10, by + bh - 15, { width: bw - 20, align: "center" });

    d.y = top + barH + 4;
    d.x = M;

    // Rule under the masthead
    d.save();
    d.moveTo(M, d.y)
      .lineTo(d.page.width - M, d.y)
      .lineWidth(0.75)
      .strokeColor(NAVY)
      .stroke();
    d.restore();
    d.y += 10;
  }

  // ═══════════════════════════════════════════════════════════════════════
  //  INVOICE
  // ═══════════════════════════════════════════════════════════════════════

  private invoiceBody(d: Doc, data: RenderData): void {
    const co = this.co(data);
    const s = data.parties?.seller ??
      data.parties?.company ?? { name: co.name, address: co.address, gstin: co.gstin };
    const c = data.parties?.customer ?? {};
    const pw = d.page.width - 56;

    // ── Party cards ──
    // Both cards are drawn at the height of the taller one, and the cursor
    // advances by that measured height. The previous fixed `d.y += 68` meant a
    // long delivery address overflowed its box and collided with the items table.
    const cardW = pw / 2 - 4;
    const cardH = Math.max(this.partyCardHeight(d, s, cardW), this.partyCardHeight(d, c, cardW));
    // Both cards share one captured top. Reading `d.y` a second time would take
    // whatever the first card left behind rather than the row both belong to.
    const cardTop = d.y;
    // "Sold by" / "Billing & shipping address" is the wording every Indian
    // marketplace invoice uses, and it is what a buyer's finance team looks for.
    this.partyCard(d, "SOLD BY", s, 28, cardTop, cardW, cardH);
    this.partyCard(d, "BILLING & SHIPPING ADDRESS", c, 32 + pw / 2, cardTop, cardW, cardH);
    d.y = cardTop + cardH + 10;
    d.x = 28;

    // ── Order meta strip ──
    // Place of supply and the reverse-charge declaration are mandatory on a GST
    // tax invoice, so they ride here rather than being buried in the footer.
    const meta =
      [
        data.placeOfSupply ? `Place of supply: ${data.placeOfSupply}` : "",
        `Reverse charge: ${data.reverseCharge ? "Yes" : "No"}`,
        data.shipment?.awb ? `AWB: ${data.shipment.awb}` : "",
        data.shipment?.courier ? `Courier: ${data.shipment.courier}` : "",
      ]
        .filter(Boolean)
        .join("  ·  ") || "Standard delivery";
    d.save();
    d.rect(28, d.y, pw, 22).fill(BG_CARD);
    d.fillColor(SLATE)
      .fontSize(TYPE.small)
      .font(FR)
      .text(meta, 36, d.y + 7, { width: pw - 16, height: 12, ellipsis: true, lineBreak: false });
    d.restore();
    d.y += 28;

    // ── Items table ──
    this.itemsTable(d, data.lineItems ?? []);

    // ── Totals ──
    // Keep the tax breakdown and the amount-in-words together: splitting them
    // across a page break makes an invoice look truncated.
    if (data.tax) {
      d.y += 4;
      this.ensureSpace(d, 110);
      this.taxBox(d, data.tax);
      d.y += 4;
      this.inWords(d, data.tax.total);
    }

    // ── Payment instructions + statutory declaration ──
    this.payAndDeclare(d, co);
  }

  /**
   * Bank details a business customer pays into, and the declaration a tax
   * invoice must carry. Both are skipped entirely when unconfigured rather than
   * printing an empty box.
   */
  private payAndDeclare(d: Doc, c: DocumentCompany): void {
    const pw = d.page.width - 56;
    const bank = [
      c.bank.bankName && `Bank: ${c.bank.bankName}`,
      c.bank.accountName && `A/c name: ${c.bank.accountName}`,
      c.bank.accountNumber && `A/c no: ${c.bank.accountNumber}`,
      c.bank.ifsc && `IFSC: ${c.bank.ifsc}`,
      c.bank.branch && `Branch: ${c.bank.branch}`,
      c.bank.upiId && `UPI: ${c.bank.upiId}`,
    ].filter(Boolean) as string[];

    if (bank.length) {
      d.y += 8;
      this.ensureSpace(d, 48);
      const y = d.y;
      d.save();
      d.rect(28, y, pw, 40).fill(WHITE).lineWidth(0.5).strokeColor(LINE).stroke();
      d.rect(28, y, 112, 15).fill(NAVY);
      d.restore();
      d.fillColor(WHITE)
        .fontSize(TYPE.section)
        .font(FB)
        .text("PAYMENT DETAILS", 35, y + 4);
      d.fillColor(SLATE)
        .fontSize(TYPE.small)
        .font(FR)
        .text(bank.join("   ·   "), 35, y + 22, {
          width: pw - 14,
          height: 12,
          ellipsis: true,
          lineBreak: false,
        });
      d.y = y + 46;
    }

    if (c.declaration) {
      this.ensureSpace(d, 30);
      d.fontSize(TYPE.fine).font(FB).fillColor(SLATE).text("Declaration", 28, d.y);
      d.y += 10;
      d.fontSize(TYPE.fine).font(FR).fillColor(MUTED).text(c.declaration, 28, d.y, {
        width: pw,
        height: 20,
        ellipsis: true,
      });
      d.y += 24;
    }
  }

  /** Height a party card needs for its content, never less than the old fixed 60pt. */
  private partyCardHeight(d: Doc, p: RenderParty, w: number): number {
    const inner = w - 16;
    let h = 34; // header strip + name row
    d.fontSize(TYPE.body).font(FB);
    h += d.heightOfString(p.name || "—", { width: inner });
    d.fontSize(TYPE.small).font(FR);
    if (p.address) h += d.heightOfString(p.address, { width: inner });
    if (p.gstin) h += d.heightOfString(`GSTIN: ${p.gstin}`, { width: inner });
    if (p.phone) h += d.heightOfString(p.phone, { width: inner });
    return Math.max(78, h + 10);
  }

  private partyCard(
    d: Doc,
    label: string,
    p: RenderParty,
    x: number,
    y: number,
    w: number,
    h = 78,
  ): void {
    const inner = w - 16;
    // PDFKit's text() advances doc.y even when the call passes explicit
    // coordinates. This card is drawn at a caller-chosen (x, y), so leaving that
    // advance in place made the cursor meaningless to whoever drew next: the
    // invoice passed `d.y` for both party cards and the second one landed a
    // card-height lower than the first, with a screenful of dead space behind
    // it. Restoring the cursor makes the call positional, as it reads.
    const cursor = d.y;
    d.save();
    d.rect(x, y, w, h).fill(WHITE).lineWidth(0.6).strokeColor(LINE).stroke();
    d.rect(x, y, w, 17).fill(NAVY);
    d.fillColor(WHITE)
      .fontSize(TYPE.section)
      .font(FB)
      .text(label, x + 8, y + 5, { width: inner, height: 10, ellipsis: true, lineBreak: false });

    // Advance by each block's measured height so nothing overlaps, and bound
    // every run to the space left in the card. Without an explicit `height`,
    // PDFKit flows overflowing text onto a NEW PAGE — which silently turned
    // every 4x6 label into a two-page document.
    const bottom = y + h - 5;
    let yy = y + 22;
    const write = (text: string, size: number, font: string, colour: string): void => {
      if (!text || yy >= bottom) return;
      d.fillColor(colour).fontSize(size).font(font);
      d.text(text, x + 8, yy, { width: inner, height: bottom - yy, ellipsis: true });
      yy += d.heightOfString(text, { width: inner });
    };

    write(p.name || "—", TYPE.body, FB, NAVY);
    yy += 3;
    write(p.address ?? "", TYPE.small, FR, SLATE);
    write(p.gstin ? `GSTIN: ${p.gstin}` : "", TYPE.small, FB, SLATE);
    write(p.phone ?? "", TYPE.small, FR, MUTED);
    d.restore();
    d.y = cursor;
  }

  private itemsTable(d: Doc, items: RenderLineItem[]): void {
    const x = 28;
    const pw = d.page.width - 56;

    /**
     * One geometry for the header and the rows.
     *
     * These were previously two different anchoring schemes — the header used
     * `col - width/2` while the rows used `col` as a left edge — so the columns
     * never lined up, and the "Item" heading resolved to x = -107, i.e. printed
     * off the left of the page entirely. Declaring left edge + width once, and
     * deriving both from it, makes that class of drift impossible.
     *
     * HSN/SAC sits between the description and the quantity, as on a standard
     * GST tax invoice.
     */
    const gap = 8;
    const wNo = 26;
    const wHsn = 64;
    const wQty = 34;
    const wRate = 66;
    /**
     * The rightmost column stops short of the band's edge.
     *
     * "Amount" is right-aligned, so with the column running to the exact page
     * margin its final letter sat hard against the end of the navy header and
     * read as though it had been cut off. `PAD` is the optical gutter that every
     * printed table has and this one did not.
     */
    const PAD = 8;
    const wTotal = 74;
    const wItem = pw - (wNo + wHsn + wQty + wRate + wTotal) - gap * 2 - PAD;

    const columns: {
      label: string;
      x: number;
      w: number;
      align: "left" | "center" | "right";
    }[] = [
      { label: "#", x, w: wNo, align: "center" },
      { label: "Item", x: x + wNo, w: wItem, align: "left" },
      { label: "HSN/SAC", x: x + wNo + wItem + gap, w: wHsn, align: "left" },
      { label: "Qty", x: x + wNo + wItem + gap + wHsn, w: wQty, align: "center" },
      { label: "Rate", x: x + wNo + wItem + gap + wHsn + wQty, w: wRate, align: "right" },
      {
        label: "Amount",
        x: x + wNo + wItem + gap + wHsn + wQty + wRate + gap,
        w: wTotal,
        align: "right",
      },
    ];
    const cell = (i: number) => columns[i];
    let y = d.y;

    const headH = 22;
    const drawHeader = (): void => {
      d.save();
      d.rect(x, y, pw, headH).fill(NAVY);
      d.fillColor(WHITE).fontSize(TYPE.th).font(FB);
      for (const c of columns) {
        d.text(c.label, c.x, y + 7, { width: c.w, align: c.align, lineBreak: false });
      }
      d.restore();
      y += headH;
    };
    drawHeader();

    // Rows. A long order previously ran straight off the bottom of the page and
    // through the footer; now it breaks to a new page with the header repeated.
    d.font(FR).fontSize(TYPE.body);
    const rh = 21;
    items.forEach((it, i) => {
      if (y + rh > this.contentBottom(d)) {
        d.addPage();
        y = d.page.margins.top;
        drawHeader();
        d.font(FR).fontSize(TYPE.body);
      }
      if (i % 2) d.rect(x, y, pw, rh).fill(BG_ODD);
      // Hairline between rows: a zebra fill alone leaves the odd rows floating.
      d.save();
      d.moveTo(x, y + rh)
        .lineTo(x + pw, y + rh)
        .lineWidth(0.3)
        .strokeColor(LINE)
        .stroke();
      d.restore();

      const ty = y + 6;
      const put = (i: number, text: string) => {
        const c = cell(i);
        d.text(text, c.x, ty, {
          width: c.w,
          align: c.align,
          height: 12,
          ellipsis: true,
          lineBreak: false,
        });
      };
      d.fillColor(MUTED);
      put(0, String(i + 1));
      d.fillColor(NAVY);
      put(1, it.title || "—");
      d.fillColor(SLATE);
      put(2, it.hsn || "—");
      put(3, String(it.qty));
      put(4, this.inr(it.price));
      d.font(FB).fillColor(NAVY);
      put(5, this.inr(it.lineTotal));
      d.font(FR);
      y += rh;
    });

    d.moveTo(x, y)
      .lineTo(x + pw, y)
      .lineWidth(1)
      .strokeColor(NAVY)
      .stroke();
    d.y = y + 6;
  }

  /**
   * Lowest y a body element may occupy before it would collide with the
   * verification block, signature seal and footer, which are all drawn at fixed
   * offsets from the bottom of the page.
   */
  private contentBottom(d: Doc): number {
    return d.page.height - 175;
  }

  /** Move to a fresh page when `needed` points don't remain. Returns true if it did. */
  private ensureSpace(d: Doc, needed: number): boolean {
    if (d.y + needed <= this.contentBottom(d)) return false;
    d.addPage();
    d.y = d.page.margins.top;
    return true;
  }

  private taxBox(d: Doc, t: RenderTax): void {
    const w = 236,
      x = d.page.width - 28 - w;
    let y = d.y;

    d.save();
    d.rect(x, y, w, 20).fill(NAVY);
    d.fillColor(WHITE)
      .fontSize(TYPE.section)
      .font(FB)
      .text("TAX BREAKDOWN", x + 10, y + 6);
    d.restore();
    y += 24;

    const row = (label: string, val: string, b = false): void => {
      if (b) {
        // The grand total gets its own tinted band — on a printed invoice this
        // is the one number people look for first.
        d.save();
        d.rect(x, y - 4, w, 24).fill(ACCENT_LIGHT);
        d.restore();
      }
      d.font(b ? FB : FR)
        .fontSize(b ? TYPE.total : TYPE.body)
        .fillColor(b ? NAVY : SLATE);
      d.text(label, x + 10, y + (b ? 2 : 0), { width: w - 100 });
      d.text(val, x + w - 90, y + (b ? 2 : 0), { width: 80, align: "right" });
      y += b ? 26 : 15;
    };
    row("Taxable Value", this.inr(t.taxable));
    // Exactly one split applies: IGST for an inter-state supply, CGST+SGST for
    // intra-state. Printing both would misstate the tax charged.
    if (t.igst > 0) {
      row(`IGST (${t.rate.toFixed(1)}%)`, this.inr(t.igst));
    } else {
      row(`CGST (${(t.rate / 2).toFixed(1)}%)`, this.inr(t.cgst));
      row(`SGST (${(t.rate / 2).toFixed(1)}%)`, this.inr(t.sgst));
    }
    d.moveTo(x + 6, y - 2)
      .lineTo(x + w - 6, y - 2)
      .lineWidth(0.5)
      .strokeColor(SLATE)
      .stroke();
    row("Grand Total", this.inr(t.total), true);
    d.y = y;
  }

  /**
   * The total spelled out.
   *
   * Rule 46 of the CGST Rules does not mandate it, but every Indian marketplace
   * invoice carries it and finance teams check against it — it is the guard
   * against a tampered figure.
   */
  private inWords(d: Doc, n: number): void {
    const w = this.numWords(n);
    const y = d.y;
    const pw = d.page.width - 56;
    d.save();
    d.rect(28, y, pw, 24).fill(BG_CARD).lineWidth(0.5).strokeColor(ACCENT_MID).stroke();
    d.restore();
    d.fontSize(TYPE.small)
      .font(FR)
      .fillColor(MUTED)
      .text("Amount in words", 36, y + 8, { width: 92, lineBreak: false });
    d.fontSize(TYPE.body).font(FB).fillColor(NAVY);
    d.text(`Indian Rupees ${w} only`, 132, y + 7, {
      width: pw - 112,
      height: 12,
      ellipsis: true,
      lineBreak: false,
    });
    d.y = y + 30;
  }

  // ═══════════════════════════════════════════════════════════════════════
  //  PACKING SLIP — a warehouse pick list, deliberately price-free
  // ═══════════════════════════════════════════════════════════════════════

  /**
   * What a packer actually needs: what to pick, how many, and a box to tick.
   *
   * Prices are intentionally absent. A packing slip travels inside the carton,
   * and printing amounts on it exposes what the customer paid to anyone handling
   * the parcel — and invites disputes when a gift or a partial shipment ships.
   */
  private packingSlipBody(d: Doc, data: RenderData, barcode: Barcode | null): void {
    const s = data.shipment ?? {};
    const pw = d.page.width - 56;
    const items = data.lineItems ?? [];

    // ── Ship-to + order reference ──
    const top = d.y;
    const half = pw / 2 - 4;
    const shipTo = s.to ?? data.parties?.customer ?? {};
    const cardH = Math.max(this.partyCardHeight(d, shipTo, half), 60);
    this.partyCard(d, "SHIP TO", shipTo, 28, top, half, cardH);

    d.save();
    d.rect(32 + pw / 2, top, half, cardH)
      .fill(WHITE)
      .lineWidth(0.4)
      .strokeColor(LINE)
      .stroke();
    d.rect(32 + pw / 2, top, half, 14).fill(NAVY);
    d.fillColor(WHITE)
      .fontSize(TYPE.fine)
      .font(FB)
      .text("ORDER", 38 + pw / 2, top + 4, { width: half - 12 });
    d.restore();
    let ry = top + 20;
    for (const [label, value] of [
      ["Order", data.serialRef ?? data.number],
      ["AWB", s.awb ?? "—"],
      ["Courier", s.courier ?? "—"],
      ["Items", `${items.reduce((n, i) => n + i.qty, 0)} unit(s) · ${items.length} line(s)`],
    ]) {
      d.fontSize(TYPE.fine)
        .font(FR)
        .fillColor(MUTED)
        .text(label, 38 + pw / 2, ry, { width: 40 });
      d.fontSize(TYPE.small)
        .font(FB)
        .fillColor(SLATE)
        .text(value, 78 + pw / 2, ry, { width: half - 56 });
      ry += 11;
    }
    d.y = top + cardH + 8;

    // ── Pick list ──
    /**
     * Columns are laid out from the right edge inwards, inside an 8pt gutter.
     *
     * The "Picked" column previously started at `pw - 30` and was 40 wide, so it
     * ended 10pt past the end of the navy header band — the heading printed
     * half-off the table and read as truncated.
     */
    const x = 28;
    const PAD = 8;
    const right = x + pw - PAD;
    const gap = 6;
    const wPick = 44;
    const wQty = 42;
    const wSku = 74;
    const xPick = right - wPick;
    const xQty = xPick - gap - wQty;
    const xSku = xQty - gap - wSku;
    const cols = [x + 8, x + 34, xSku, xQty, xPick];
    const cw = [20, xSku - gap - (x + 34), wSku, wQty, wPick];
    const hd = ["#", "Item", "SKU / Bin", "Qty", "Picked"];
    const al: ("left" | "center" | "right")[] = ["center", "left", "left", "center", "center"];
    let y = d.y;

    const drawHeader = (): void => {
      d.save();
      d.rect(x, y, pw, 18).fill(NAVY);
      d.fillColor(WHITE).fontSize(TYPE.small).font(FB);
      hd.forEach((l, i) => d.text(l, cols[i], y + 5, { width: cw[i], align: al[i] }));
      d.restore();
      y += 18;
    };
    drawHeader();

    // Taller rows than an invoice: a packer reads this at arm's length while
    // holding a carton, and needs a tick box big enough to mark with a pen.
    const rh = 22;
    d.font(FR).fontSize(8);
    items.forEach((it, i) => {
      if (y + rh > this.contentBottom(d)) {
        d.addPage();
        y = d.page.margins.top;
        drawHeader();
        d.font(FR).fontSize(8);
      }
      if (i % 2) d.rect(x, y, pw, rh).fill(BG_ODD);
      d.fillColor(SLATE);
      d.text(String(i + 1), cols[0], y + 7, { width: cw[0], align: "center" });
      d.text(it.title || "—", cols[1], y + 7, { width: cw[1] - 8 });
      d.fontSize(TYPE.small)
        .fillColor(MUTED)
        .text(s.warehouse ? `${s.warehouse}` : "—", cols[2], y + 7, { width: cw[2] });
      d.fontSize(10)
        .font(FB)
        .fillColor(NAVY)
        .text(`× ${it.qty}`, cols[3], y + 5, { width: cw[3], align: "center" });
      // Empty tick box.
      d.save();
      d.rect(cols[4] + cw[4] / 2 - 6, y + 5, 12, 12)
        .lineWidth(0.8)
        .strokeColor(SLATE)
        .stroke();
      d.restore();
      d.font(FR).fontSize(8);
      y += rh;
    });
    d.moveTo(x, y).lineWidth(1).strokeColor(NAVY).stroke();
    d.y = y + 10;

    // ── Package facts + barcode for the scanner ──
    const facts = [
      s.weightGrams ? `${s.weightGrams} g` : "",
      s.dims || "",
      s.packageType || "Box",
      s.zone ? `Zone ${s.zone}` : "",
      s.hub || "",
    ].filter(Boolean);
    if (facts.length) {
      d.save();
      d.rect(28, d.y, pw, 16).fill(BG_CARD);
      d.fillColor(SLATE)
        .fontSize(TYPE.small)
        .font(FR)
        .text(facts.join("  ·  "), 36, d.y + 5, { width: pw - 16 });
      d.restore();
      d.y += 22;
    }
    if (barcode) {
      try {
        // Advance by the height the image actually occupies, not a guess: the
        // fixed 44pt left the picker's signature block overlapping the bars on
        // any barcode taller than that.
        const drawW = 200;
        const drawH = (drawW * barcode.height) / barcode.width;
        d.image(barcode.png, 28, d.y, { width: drawW, height: drawH });
        d.y += drawH + 8;
      } catch {
        /* barcode is a convenience, not a requirement */
      }
    }
  }

  // ═══════════════════════════════════════════════════════════════════════
  //  SHIPPING / AWB / RETURN LABEL
  // ═══════════════════════════════════════════════════════════════════════

  /**
   * Carrier-format shipping / AWB / return label on 4x6in thermal stock.
   *
   * Modelled on the labels the Indian carriers actually put through a sorter —
   * Delhivery, Blue Dart, Shiprocket, Amazon Transportation Services — which all
   * share the same reading order and the same fixed bands:
   *
   *   1. Carrier / merchant identity, so a handler knows whose parcel it is
   *   2. Destination sort code, set large enough to read off a moving belt
   *   3. The scannable AWB, with its human-readable digits beneath
   *   4. Consignee — the largest address block on the label
   *   5. Shipper / return-to, deliberately smaller
   *   6. Package facts and the order reference, for manual reconciliation
   *
   * Every band is placed at a coordinate computed here rather than by letting
   * PDFKit's cursor flow. The previous version read `d.y` between blocks, and
   * because `d.text()` advances that cursor even when handed explicit
   * coordinates, each band drifted further than the last: the hub code fell a
   * whole band low, the "AWB / TRACKING" caption printed on top of the barcode,
   * and the FROM card ran off the bottom of the 4x6 stock.
   */
  private labelBody(
    d: Doc,
    type: DocType,
    data: RenderData,
    barcode: Barcode | null,
    refBarcode: Barcode | null = null,
    logo: Buffer | null = null,
  ): void {
    const s = data.shipment ?? {};
    const co = this.co(data);
    const ret = type === "return_label";
    // A return travels the other way, so the parties swap.
    const from = ret ? s.to : s.from;
    const to = ret ? s.from : s.to;
    const w = d.page.width;
    const h = d.page.height;
    const m = 12;
    const inner = w - m * 2;

    this.cutMarks(d);

    // ── 1. Identity band ──────────────────────────────────────────────────
    // The label carried no logo and no company name at all, so a parcel sitting
    // at a hub was attributable only by decoding its barcode.
    // The band is white with a rule beneath, not a solid fill. Labels go through
    // monochrome thermal printers, where a full-bleed dark band burns ribbon and
    // renders a colour logo as an unreadable smudge — the brand mark was sitting
    // on navy, and the dark half of it disappeared into the background.
    const headH = 30;
    const badge = type === "awb_label" ? "AWB" : type === "shipping_label" ? "SHIPPING" : "RETURN";
    const accent = ret ? RED : NAVY;
    d.save();
    d.rect(0, 0, w, headH).fill(WHITE);
    let logoDrawn = false;
    if (logo) {
      try {
        const lh = 17;
        d.image(logo, m, (headH - lh) / 2, { height: lh });
        logoDrawn = true;
      } catch {
        /* fall through to the wordmark */
      }
    }
    // The bundled mark is the full lockup — it already sets the brand name — so
    // printing the wordmark beside it rendered "CogniBazaar" twice in a row.
    if (!logoDrawn) {
      d.fillColor(accent)
        .fontSize(12)
        .font(FB)
        .text(co.brand, m, 9, { width: inner * 0.55, height: 14, ellipsis: true, lineBreak: false });
    }
    // Document kind as a solid pill: the one thing a handler needs to identify
    // at arm's length, and the only place the band spends ink.
    const badgeW = Math.max(46, d.font(FB).fontSize(11).widthOfString(badge) + 16);
    d.rect(w - m - badgeW, 5, badgeW, headH - 10).fill(accent);
    d.fillColor(WHITE)
      .fontSize(11)
      .font(FB)
      .text(badge, w - m - badgeW, 11, {
        width: badgeW,
        align: "center",
        height: 13,
        lineBreak: false,
      });
    d.rect(0, headH - 1.5, w, 1.5).fill(accent);
    d.restore();

    // ── 2. Carrier strip ──────────────────────────────────────────────────
    let y = headH;
    const carrierH = 15;
    d.save();
    d.rect(0, y, w, carrierH).fill(BG_CARD);
    d.fillColor(SLATE)
      .fontSize(TYPE.fine)
      .font(FB)
      .text(`CARRIER: ${(s.courier || "—").toUpperCase()}`, m, y + 4, {
        width: inner * 0.6,
        height: 9,
        ellipsis: true,
        lineBreak: false,
      });
    d.restore();
    y += carrierH + 6;

    // ── 3. Routing block ──────────────────────────────────────────────────
    const zone = (s.zone || "").trim();
    const hub = (s.hub || "").trim();
    if (zone || hub) {
      const routeH = 42;
      d.save();
      d.rect(m, y, inner, routeH).fill(BG_CARD).lineWidth(1).strokeColor(NAVY).stroke();
      d.restore();
      d.fillColor(MUTED)
        .fontSize(TYPE.fine)
        .font(FR)
        .text("ROUTE", m + 6, y + 4, { width: 60, height: 9, lineBreak: false });
      d.fillColor(NAVY)
        .fontSize(24)
        .font(FB)
        .text(zone || hub, m + 6, y + 13, {
          width: inner - 96,
          height: 26,
          ellipsis: true,
          lineBreak: false,
        });
      if (zone && hub) {
        d.fillColor(SLATE)
          .fontSize(11)
          .font(FB)
          .text(hub, m + 6, y + 22, {
            width: inner - 12,
            align: "right",
            height: 13,
            ellipsis: true,
            lineBreak: false,
          });
      }
      y += routeH + 6;
    }

    // ── 4. Scannable AWB ──────────────────────────────────────────────────
    // bwip-js already prints the digits under the bars (`includetext`), so the
    // separate 15pt repeat that used to follow was a duplicate — and because the
    // cursor had only been advanced by a hardcoded 52pt, it landed on the image.
    d.fillColor(MUTED)
      .fontSize(TYPE.fine)
      .font(FR)
      .text(ret ? "RETURN AWB" : "AWB / TRACKING", m, y, {
        width: inner,
        height: 9,
        lineBreak: false,
      });
    y += 11;
    if (barcode) {
      try {
        const drawH = Math.min(54, (inner * barcode.height) / barcode.width);
        const drawW = (drawH * barcode.width) / barcode.height;
        d.image(barcode.png, m + (inner - drawW) / 2, y, { width: drawW, height: drawH });
        y += drawH + 6;
      } catch {
        y += 6;
      }
    } else {
      // No barcode: the number still has to be readable by hand.
      d.fillColor(NAVY)
        .fontSize(15)
        .font(FB)
        .text(s.awb || data.number, m, y, { width: inner, height: 17, lineBreak: false });
      y += 22;
    }

    d.save();
    d.moveTo(m, y)
      .lineTo(w - m, y)
      .lineWidth(0.5)
      .strokeColor(LINE)
      .stroke();
    d.restore();
    y += 5;

    // ── Bottom-anchored blocks, reserved before the addresses are sized ────
    // A 4x6 label is a fixed canvas. Package facts and the reference barcode
    // belong in a known place, so their space comes out of the budget first;
    // letting them flow meant a long address pushed them off the sheet.
    const refH = refBarcode ? 20 : 0;
    const refY = h - 13 - refH;
    const factsY = refY - 19;

    // ── 5. Address cards, sharing whatever is left ────────────────────────
    const available = factsY - y - 8;
    // Natural heights first, then the surplus goes to the consignee card. Both
    // cards used to take a fixed share of the space regardless of how much text
    // they held, which left a near-empty band above the facts strip whenever the
    // addresses were short. The consignee block is the one a courier reads, so
    // it is the one that grows.
    const fromH = Math.max(
      40,
      Math.min(this.partyCardHeight(d, from ?? {}, inner), available * 0.42),
    );
    const toH = Math.max(52, available - fromH - 6);
    this.partyCard(d, ret ? "RETURN TO" : "DELIVER TO", to ?? {}, m, y, inner, toH);
    this.partyCard(d, ret ? "RETURN FROM" : "FROM", from ?? {}, m, y + toH + 6, inner, fromH);

    // ── 6. Package facts ──
    const facts = [
      s.weightGrams ? `${s.weightGrams} g` : "",
      s.dims || "",
      s.packageType || "Box",
      s.warehouse || "",
    ].filter(Boolean);
    if (facts.length) {
      d.save();
      d.rect(m, factsY, inner, 15).fill(BG_CARD);
      d.fillColor(SLATE)
        .fontSize(TYPE.fine)
        .font(FR)
        .text(facts.join("  ·  "), m + 5, factsY + 4, {
          width: inner - 10,
          height: 9,
          ellipsis: true,
          lineBreak: false,
        });
      d.restore();
    }

    // ── Order reference: scannable for the warehouse, printed for a human ──
    if (refBarcode) {
      try {
        const drawH = refH;
        const drawW = Math.min(inner * 0.55, (drawH * refBarcode.width) / refBarcode.height);
        d.image(refBarcode.png, m, refY, { width: drawW, height: drawH });
      } catch {
        /* the printed reference below still identifies the order */
      }
    }
    d.fillColor(MUTED)
      .fontSize(TYPE.fine)
      .font(FR)
      .text(`Ref ${data.number}`, m, h - 11, {
        width: inner,
        align: "right",
        height: 9,
        ellipsis: true,
        lineBreak: false,
      });
  }

  /** Corner crop marks so a 4x6 label can be trimmed from a larger sheet. */
  private cutMarks(d: Doc): void {
    const len = 8;
    const w = d.page.width;
    const h = d.page.height;
    d.save();
    d.lineWidth(0.4).strokeColor(MUTED);
    for (const [x, y, dx, dy] of [
      [0, 0, 1, 1],
      [w, 0, -1, 1],
      [0, h, 1, -1],
      [w, h, -1, -1],
    ]) {
      d.moveTo(x, y)
        .lineTo(x + dx * len, y)
        .stroke();
      d.moveTo(x, y)
        .lineTo(x, y + dy * len)
        .stroke();
    }
    d.restore();
  }

  private addrCard(d: Doc, label: string, p: RenderParty, x: number, y: number, w: number): void {
    d.save();
    d.rect(x, y, w, 76).fill(WHITE).lineWidth(0.6).strokeColor(LINE).stroke();
    d.rect(x, y, w, 16).fill(NAVY);
    d.fillColor(WHITE)
      .fontSize(TYPE.fine)
      .font(FB)
      .text(label, x + 6, y + 5, { width: w - 12 });
    d.fillColor(SLATE)
      .fontSize(8)
      .font(FB)
      .text(p.name || "—", x + 6, y + 20, { width: w - 12 });
    d.fontSize(TYPE.small).font(FR).fillColor(MUTED);
    if (p.address) d.text(p.address, x + 6, y + 32, { width: w - 12 });
    if (p.phone) d.text(p.phone, x + 6, y + 58, { width: w - 12 });
    d.restore();
  }

  // ═══════════════════════════════════════════════════════════════════════
  //  CREDIT / DEBIT / REFUND / WARRANTY
  // ═══════════════════════════════════════════════════════════════════════

  private noteBody(d: Doc, data: RenderData): void {
    d.fontSize(14)
      .font(FB)
      .fillColor(NAVY)
      .text((data.title || "NOTE").toUpperCase(), 28, d.y);
    d.moveDown(0.4);
    d.fontSize(8).font(FR).fillColor(SLATE);
    if (data.parties?.customer?.name) d.text("Customer: " + data.parties.customer.name, 28, d.y);
    if (data.originalNumber) d.text("Against: " + data.originalNumber, 28, d.y + 11);
    d.text("Reason: " + (data.reason || "—"), 28, d.y + 22);
    d.moveDown(0.8);
    const amt = data.amount ?? data.tax?.total ?? 0;
    d.save();
    d.rect(28, d.y, 180, 36).fill(WHITE).lineWidth(0.8).strokeColor(NAVY).stroke();
    d.fillColor(MUTED)
      .fontSize(7)
      .font(FR)
      .text("Amount", 38, d.y + 4);
    d.fillColor(NAVY)
      .fontSize(15)
      .font(FB)
      .text(this.inr(amt), 38, d.y + 14);
    d.restore();
    d.y += 42;
  }

  private warrantyBody(d: Doc, data: RenderData): void {
    d.fontSize(14).font(FB).fillColor(NAVY).text("WARRANTY CERTIFICATE", { align: "center" });
    d.moveDown(0.3);
    d.fontSize(7.5)
      .font(FR)
      .fillColor(MUTED)
      .text("This certifies that the product below is covered by the stated warranty.", {
        align: "center",
      });
    d.moveDown(0.6);
    const c = this.co(data);
    for (const [l, v] of [
      ["Product", data.productName || "—"],
      ["Order Ref", data.serialRef || data.number],
      ["Customer", data.parties?.customer?.name || "—"],
      ["Warranty", data.warrantyPeriod || c.warranty || "—"],
      ["Issued", this.fmt(data.issuedAt)],
      ["Issuer", c.name || "—"],
    ]) {
      d.save();
      d.rect(48, d.y, d.page.width - 96, 22)
        .fill(WHITE)
        .lineWidth(0.4)
        .strokeColor(LINE)
        .stroke();
      d.restore();
      d.font(FB)
        .fontSize(TYPE.small)
        .fillColor(MUTED)
        .text(l.toUpperCase(), 56, d.y + 6, { width: 100 });
      d.font(FR)
        .fontSize(8)
        .fillColor(SLATE)
        .text(v, 170, d.y + 6, { width: d.page.width - 240 });
      d.y += 24;
    }
  }

  // ═══════════════════════════════════════════════════════════════════════
  //  VERIFICATION QR
  // ═══════════════════════════════════════════════════════════════════════

  private verifyBlock(d: Doc, data: RenderData, qr: Buffer | null): void {
    const y = d.page.height - 162;
    const cursor = d.y;
    // Fix position so it doesn't scroll
    d.fontSize(TYPE.small).font(FB).fillColor(NAVY).text("VERIFICATION", 28, y, { width: 160 });
    d.fontSize(TYPE.fine).font(FR).fillColor(MUTED);
    d.text("Hash: " + data.verifyHash.slice(0, 20) + "…", 28, y + 10, { width: 160 });
    d.fillColor(ACCENT)
      .fontSize(TYPE.fine)
      .text("Verify online →", 28, y + 20, { width: 160 });
    if (qr) {
      try {
        d.image(qr, d.page.width - 28 - 68, y - 2, { width: 68 });
      } catch {
        /* */
      }
    }
    d.y = cursor;
  }

  // ═══════════════════════════════════════════════════════════════════════
  //  SIGNATURE
  // ═══════════════════════════════════════════════════════════════════════

  /**
   * Signature block.
   *
   * There used to be a drawn "rubber stamp" here — two concentric rings around
   * the brand name, a seal legend and a star, printed beside the signature. It
   * has been removed. It sat on top of the verification QR code, its ring text
   * wrapped mid-word inside the 52pt circle ("COGNIBAZA / AR"), and no invoice
   * from Amazon, Flipkart or any GST-compliant ERP carries one: a digitally
   * signed document is authenticated by the signature and the hash printed
   * above, and a decorative seal beside them implies a second, non-existent
   * attestation.
   *
   * What remains is the part that carries meaning — who signed, and the
   * signature digest that can be checked against the verification URL.
   */
  private signatureSeal(d: Doc, data: RenderData): void {
    const c = this.co(data);
    const cursor = d.y;
    const w = 240;
    const y = d.page.height - 112;
    const inner = w - 12;

    d.save();
    d.roundedRect(28, y, w, 58, 3).fill(WHITE).lineWidth(0.4).strokeColor(LINE).stroke();
    d.restore();
    // The rule is the space a wet signature goes above.
    d.moveTo(34, y + 18)
      .lineTo(28 + w - 6, y + 18)
      .lineWidth(0.6)
      .strokeColor(NAVY)
      .stroke();

    // Three single-line rows at known offsets. Role and company used to be
    // joined into one string that wrapped to two lines and ran straight through
    // the digest line printed at a fixed offset beneath it; splitting them means
    // neither can grow into the other's row.
    const row = (text: string, dy: number, size: number, font: string, colour: string): void => {
      if (!text) return;
      d.fillColor(colour)
        .fontSize(size)
        .font(font)
        .text(text, 34, y + dy, { width: inner, height: size + 2, ellipsis: true, lineBreak: false });
    };

    row(c.signatory || "Authorised Signatory", 22, TYPE.small, FB, NAVY);
    row(c.name, 33, TYPE.fine, FR, SLATE);
    const sig = data.signature || "";
    row("Digitally signed" + (sig ? `: ${sig.slice(0, 26)}…` : ""), 44, TYPE.fine, FR, MUTED);

    d.y = cursor;
  }

  // ═══════════════════════════════════════════════════════════════════════
  //  FOOTER
  // ═══════════════════════════════════════════════════════════════════════

  private pageFoot(d: Doc, data: RenderData): void {
    const c = this.co(data);
    // Only print the notes the administrator has actually configured — an empty
    // registry should leave the footer sparse, not littered with "Support: ".
    const notes =
      data.footerNotes ??
      [
        c.returnPolicy && `Return: ${c.returnPolicy}`,
        c.warranty && `Warranty: ${c.warranty}`,
        c.support && `Support: ${c.support}`,
        c.customerCare && `Care: ${c.customerCare}`,
        ...c.footerNotes,
        c.website,
      ].filter((n): n is string => !!n);
    const y = d.page.height - 30;
    d.save();
    d.moveTo(28, y - 3)
      .lineTo(d.page.width - 28, y - 3)
      .lineWidth(0.3)
      .strokeColor(LINE)
      .stroke();
    d.restore();
    d.fontSize(TYPE.fine).font(FR).fillColor(MUTED);
    // `height` + `ellipsis` are load-bearing, not cosmetic: without them a long
    // set of footer notes wraps past the bottom margin and PDFKit silently
    // appends a blank page to every document.
    d.text(notes.join("  ·  "), 28, y, {
      width: d.page.width - 56,
      align: "center",
      height: 22,
      ellipsis: true,
    });
  }

  // ═══════════════════════════════════════════════════════════════════════
  //  FORMATTERS
  // ═══════════════════════════════════════════════════════════════════════

  private inr(n: number): string {
    const v = Math.round(n || 0),
      s = v < 0 ? "−" : "",
      a = Math.abs(v).toString();
    // Indian numbering: last 3 digits, then groups of 2
    const f =
      a.length <= 3 ? a : a.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ",") + "," + a.slice(-3);
    return s + "₹ " + f;
  }

  private numWords(n: number): string {
    if (n <= 0) return "Zero";
    const o = [
      "",
      "One",
      "Two",
      "Three",
      "Four",
      "Five",
      "Six",
      "Seven",
      "Eight",
      "Nine",
      "Ten",
      "Eleven",
      "Twelve",
      "Thirteen",
      "Fourteen",
      "Fifteen",
      "Sixteen",
      "Seventeen",
      "Eighteen",
      "Nineteen",
    ];
    const tw = [
      "",
      "",
      "Twenty",
      "Thirty",
      "Forty",
      "Fifty",
      "Sixty",
      "Seventy",
      "Eighty",
      "Ninety",
    ];
    const cv = (x: number): string =>
      x < 20 ? o[x] : tw[Math.floor(x / 10)] + (x % 10 ? " " + o[x % 10] : "");
    const parts: string[] = [];
    let v = n;
    if (v >= 1e7) {
      parts.push(cv(Math.floor(v / 1e7)) + " Crore");
      v %= 1e7;
    }
    if (v >= 1e5) {
      parts.push(cv(Math.floor(v / 1e5)) + " Lakh");
      v %= 1e5;
    }
    if (v >= 1e3) {
      parts.push(cv(Math.floor(v / 1e3)) + " Thousand");
      v %= 1e3;
    }
    if (v >= 100) {
      parts.push(o[Math.floor(v / 100)] + " Hundred");
      v %= 100;
    }
    if (v > 0) parts.push(cv(v));
    return parts.join(" ") || "Zero";
  }

  private fmt(d: Date | string): string {
    const date = typeof d === "string" ? new Date(d) : d;
    if (!date || isNaN(date.getTime())) return "—";
    return date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
  }
}
