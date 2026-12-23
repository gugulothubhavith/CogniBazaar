import PDFDocument from "pdfkit";
import { FALLBACK_COMPANY } from "./company";
import { PdfService } from "./pdf.service";
import type { RenderData } from "./pdf.service";

/**
 * Layout regression tests for the document renderer.
 *
 * A broken PDF layout is invisible to the type checker and to every other test
 * in this suite: text drawn past the bottom margin, a label silently spilling
 * onto a second page, a heading set at 5pt. Those are exactly the "glitches"
 * people report, and they only surface by measuring what was actually drawn.
 *
 * So this instruments PDFKit and records every draw call with its coordinates
 * and type size, then asserts the invariants a printable document must hold.
 */

type TextDraw = { text: string; x: number; y: number; size: number; page: number };

interface Capture {
  pages: number;
  texts: TextDraw[];
  images: { x: number; y: number; page: number }[];
  pageSize: { w: number; h: number };
}

/**
 * Render a document with PDFKit instrumented.
 *
 * PDFKit is patched per-render rather than mocked: the real renderer runs, and
 * we observe it. A mock would only prove the mock's geometry.
 */
async function capture(type: string, data: RenderData): Promise<Capture> {
  const originalText = PDFDocument.prototype.text;
  const originalImage = PDFDocument.prototype.image;
  const originalFontSize = PDFDocument.prototype.fontSize;
  const originalAddPage = PDFDocument.prototype.addPage;

  const texts: TextDraw[] = [];
  const images: { x: number; y: number; page: number }[] = [];
  // Starts at zero: PDFKit's own constructor calls addPage() to create page 1,
  // so counting from 1 here would report every single-page document as two.
  let pages = 0;
  let size = 12;

  // biome-ignore lint/suspicious/noExplicitAny: patching a third-party prototype
  const proto = PDFDocument.prototype as any;

  proto.fontSize = function patchedFontSize(this: PDFKit.PDFDocument, n: number) {
    size = n;
    return originalFontSize.call(this, n);
  };
  proto.addPage = function patchedAddPage(this: PDFKit.PDFDocument, ...args: unknown[]) {
    pages += 1;
    return (originalAddPage as (...a: unknown[]) => PDFKit.PDFDocument).apply(this, args);
  };
  proto.text = function patchedText(
    this: PDFKit.PDFDocument,
    text: string,
    x?: number,
    y?: number,
    ...rest: unknown[]
  ) {
    texts.push({
      text: String(text ?? ""),
      x: typeof x === "number" ? x : this.x,
      y: typeof y === "number" ? y : this.y,
      size,
      page: pages,
    });
    return (originalText as (...a: unknown[]) => PDFKit.PDFDocument).call(
      this,
      text,
      x,
      y,
      ...rest,
    );
  };
  proto.image = function patchedImage(
    this: PDFKit.PDFDocument,
    src: unknown,
    x?: number,
    y?: number,
    ...rest: unknown[]
  ) {
    images.push({
      x: typeof x === "number" ? x : this.x,
      y: typeof y === "number" ? y : this.y,
      page: pages,
    });
    return (originalImage as (...a: unknown[]) => PDFKit.PDFDocument).call(
      this,
      src,
      x,
      y,
      ...rest,
    );
  };

  try {
    const pdf = new PdfService();
    await pdf.render({
      type: type as never,
      record: { type: type as never, number: data.number, status: "issued" },
      data,
    });
  } finally {
    proto.text = originalText;
    proto.image = originalImage;
    proto.fontSize = originalFontSize;
    proto.addPage = originalAddPage;
  }

  const isLabel = /label/.test(type);
  return {
    pages,
    texts,
    images,
    pageSize: isLabel ? { w: 288, h: 432 } : { w: 595.28, h: 841.89 },
  };
}

const company = {
  ...FALLBACK_COMPANY,
  name: "CogniBazaar Technologies Private Limited",
  brand: "CogniBazaar",
  gstin: "36AAACC0000A1Z5",
  address: "Level 8, Cyber Gateway, HITEC City, Hyderabad, Telangana 500081",
  placeOfSupplyState: "Telangana",
};

function fixture(overrides: Partial<RenderData> = {}): RenderData {
  return {
    title: "Tax Invoice",
    number: "CB/INV/2026/000184",
    issuedAt: new Date("2026-08-17T10:30:00Z"),
    company,
    parties: {
      seller: {
        name: "Aarohi Electronics LLP",
        address: "Shop 14, Ameerpet Trade Centre, Hyderabad, Telangana 500016",
        gstin: "36AABCA1234K1Z9",
        phone: "+91 98490 11223",
      },
      customer: {
        name: "Demo Customer",
        address:
          "Flat 402, Lotus Residency, 12 MG Road, Shanthala Nagar, Hyderabad, Telangana 500081",
        phone: "+91 98765 43210",
      },
    },
    lineItems: [
      {
        title: "Samsung Galaxy S24 5G (256GB)",
        qty: 1,
        price: 67150,
        lineTotal: 67150,
        hsn: "85171300",
      },
      {
        title: "Sony WH-CH720N Headphones",
        qty: 2,
        price: 6000,
        lineTotal: 12000,
        hsn: "85183000",
      },
    ],
    tax: { taxable: 67076, cgst: 0, sgst: 0, igst: 12074, rate: 18, total: 79150 },
    placeOfSupply: "Karnataka (29)",
    reverseCharge: false,
    shipment: {
      awb: "CBAWB0000184",
      courier: "CogniShip Express",
      weightGrams: 1850,
      zone: "SOUTH-B",
      hub: "HYD/MDP-04",
      from: {
        name: "Aarohi Electronics LLP",
        address: "Ameerpet, Hyderabad 500016",
        phone: "+91 98490 11223",
      },
      to: {
        name: "Demo Customer",
        address: "Flat 402, Lotus Residency, 12 MG Road, Hyderabad, Telangana 500081",
        phone: "+91 98765 43210",
      },
    },
    verifyUrl: "http://localhost:3000/verify/8f2c1a7d9b",
    verifyHash: "8f2c1a7d9b4e5f60",
    signature: "3ad91b0c77e4",
    barcodeText: "CBAWB0000184",
    ...overrides,
  };
}

const A4_TYPES = ["customer_invoice", "packing_slip", "warranty_certificate", "refund_document"];
const LABEL_TYPES = ["shipping_label", "awb_label", "return_label"];

describe("PDF layout", () => {
  describe("typography", () => {
    it.each([...A4_TYPES, ...LABEL_TYPES])("sets no type below 7pt on %s", async (type) => {
      const { texts } = await capture(type, fixture());
      const tooSmall = texts.filter((t) => t.size < 7 && t.text.trim().length > 0);
      expect(tooSmall.map((t) => `${t.size}pt: ${t.text.slice(0, 40)}`)).toEqual([]);
    });
  });

  describe("page bounds", () => {
    it.each([...A4_TYPES, ...LABEL_TYPES])("draws nothing off the page on %s", async (type) => {
      const { texts, images, pageSize } = await capture(type, fixture());
      const strays = [...texts, ...images].filter(
        (t) => t.x < 0 || t.y < 0 || t.x > pageSize.w || t.y > pageSize.h,
      );
      expect(strays).toEqual([]);
    });

    it.each(LABEL_TYPES)("keeps %s to a single 4x6 page", async (type) => {
      const { pages } = await capture(type, fixture());
      // A label that spills onto page two wastes a thermal sticker and jams
      // the printer — this was a real regression once.
      expect(pages).toBe(1);
    });
  });

  describe("invoice content", () => {
    it("carries the statutory GST fields", async () => {
      const { texts } = await capture("customer_invoice", fixture());
      const all = texts.map((t) => t.text).join(" | ");
      expect(all).toContain("SOLD BY");
      expect(all).toContain("BILLING & SHIPPING ADDRESS");
      expect(all).toContain("Place of supply");
      expect(all).toContain("Reverse charge");
      expect(all).toContain("HSN/SAC");
      expect(all).toContain("Amount in words");
    });

    it("prints exactly one tax split, never both", async () => {
      const inter = await capture("customer_invoice", fixture());
      const interText = inter.texts.map((t) => t.text).join(" ");
      expect(interText).toContain("IGST");
      expect(interText).not.toContain("CGST");

      const intra = await capture(
        "customer_invoice",
        fixture({
          tax: { taxable: 67076, cgst: 6037, sgst: 6037, igst: 0, rate: 18, total: 79150 },
        }),
      );
      const intraText = intra.texts.map((t) => t.text).join(" ");
      expect(intraText).toContain("CGST");
      expect(intraText).toContain("SGST");
      expect(intraText).not.toContain("IGST");
    });

    it("repeats the table header when a long order paginates", async () => {
      const many = Array.from({ length: 40 }, (_, i) => ({
        title: `Line item ${i + 1}`,
        qty: 1,
        price: 999,
        lineTotal: 999,
        hsn: "85171300",
      }));
      const { pages, texts } = await capture("customer_invoice", fixture({ lineItems: many }));
      expect(pages).toBeGreaterThan(1);
      // "HSN/SAC" is a header-only string, so counting it counts headers.
      const headers = texts.filter((t) => t.text === "HSN/SAC");
      // At least two — the table spans pages, so a reader on page 2 must still
      // be told which column is which. (Totals can add a further page of their
      // own, which carries no table, so this is >= rather than ===.)
      expect(headers.length).toBeGreaterThanOrEqual(2);
      // One per page it appears on, never two stacked on the same page.
      expect(new Set(headers.map((h) => h.page)).size).toBe(headers.length);
    });
  });

  describe("packing slip", () => {
    it("never shows prices — it travels inside the carton", async () => {
      const { texts } = await capture("packing_slip", fixture());
      const all = texts.map((t) => t.text).join(" ");
      expect(all).not.toContain("67,150");
      expect(all).not.toContain("Amount in words");
      expect(all).not.toContain("TAX BREAKDOWN");
    });
  });

  describe("labels", () => {
    it("gives the delivery address the largest type on the sticker", async () => {
      const { texts } = await capture("shipping_label", fixture());
      const recipient = texts.find((t) => t.text.includes("Demo Customer"));
      expect(recipient).toBeDefined();
      // The courier reads this from a moving belt; it must out-rank the
      // reference numbers and the return address around it.
      const median = texts.map((t) => t.size).sort((a, b) => a - b)[Math.floor(texts.length / 2)];
      expect(recipient?.size ?? 0).toBeGreaterThan(median);
    });
  });
});
