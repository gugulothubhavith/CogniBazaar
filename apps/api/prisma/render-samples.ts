import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { FALLBACK_COMPANY } from "../src/documents/company";
import { PdfService } from "../src/documents/pdf.service";
import type { RenderData } from "../src/documents/pdf.service";

/**
 * Render one of every document type to `.samples/` for eyeballing.
 *
 * Layout regressions in a PDF are invisible to a type checker and to the unit
 * tests: overlap, clipping, a heading colliding with a table, a label spilling
 * onto a second page. The only way to catch them is to produce the artefact and
 * look at it, so this exists to make that a one-line job.
 *
 *     npx tsx prisma/render-samples.ts
 */
const company = {
  ...FALLBACK_COMPANY,
  name: "CogniBazaar Technologies Private Limited",
  brand: "CogniBazaar",
  gstin: "36AAACC0000A1Z5",
  address: "Level 8, Cyber Gateway, HITEC City, Hyderabad, Telangana 500081",
  placeOfSupplyState: "Telangana",
  bank: {
    bankName: "HDFC Bank",
    accountName: "CogniBazaar Technologies Pvt Ltd",
    accountNumber: "50200012345678",
    ifsc: "HDFC0000123",
    branch: "Madhapur, Hyderabad",
    upiId: "cognibazaar@hdfcbank",
  },
  declaration:
    "We declare that this invoice shows the actual price of the goods described and that all particulars are true and correct.",
};

const base: RenderData = {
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
      title: "Samsung Galaxy S24 5G (256GB, Onyx Black)",
      qty: 1,
      price: 67150,
      lineTotal: 67150,
      hsn: "85171300",
    },
    {
      title: "Sony WH-CH720N Wireless ANC Headphones",
      qty: 2,
      price: 6000,
      lineTotal: 12000,
      hsn: "85183000",
    },
    {
      title: "Apple Watch SE (2nd Gen, 40mm, GPS, Midnight)",
      qty: 1,
      price: 12560,
      lineTotal: 12560,
      hsn: "91021900",
    },
  ],
  tax: { taxable: 78568, cgst: 0, sgst: 0, igst: 14142, rate: 18, total: 92710 },
  totals: { grand: 92710 },
  placeOfSupply: "Karnataka (29)",
  reverseCharge: false,
  shipment: {
    awb: "CBAWB0000184",
    courier: "CogniShip Express",
    weightGrams: 1850,
    dims: "32 x 24 x 12 cm",
    packageType: "Box",
    zone: "SOUTH-B",
    hub: "HYD/MDP-04",
    warehouse: "WH-HYD-02",
    from: {
      name: "Aarohi Electronics LLP",
      address: "Shop 14, Ameerpet Trade Centre, Hyderabad, Telangana 500016",
      phone: "+91 98490 11223",
    },
    to: {
      name: "Demo Customer",
      address:
        "Flat 402, Lotus Residency, 12 MG Road, Shanthala Nagar, Hyderabad, Telangana 500081",
      phone: "+91 98765 43210",
    },
  },
  verifyUrl: "http://localhost:3000/verify/8f2c1a7d9b",
  verifyHash: "8f2c1a7d9b4e5f60",
  signature: "3ad91b0c77e4",
  barcodeText: "CBAWB0000184",
  footerNotes: [
    "Goods once sold are subject to our published returns policy.",
    "Subject to Hyderabad jurisdiction.",
  ],
};

/** A deliberately long order, to prove the table paginates with its header. */
const manyItems = Array.from({ length: 34 }, (_, i) => ({
  title: `Line item ${i + 1} — a deliberately long product title to test truncation behaviour`,
  qty: (i % 4) + 1,
  price: 1200 + i * 37,
  lineTotal: (1200 + i * 37) * ((i % 4) + 1),
  hsn: "85171300",
}));

async function main() {
  const pdf = new PdfService();
  const out = resolve(process.cwd(), ".samples");
  mkdirSync(out, { recursive: true });

  const jobs: { type: string; title: string; data?: Partial<RenderData> }[] = [
    { type: "customer_invoice", title: "Tax Invoice" },
    { type: "seller_invoice", title: "Seller Invoice" },
    { type: "packing_slip", title: "Packing Slip" },
    { type: "shipping_label", title: "Shipping Label" },
    { type: "awb_label", title: "AWB Label" },
    { type: "return_label", title: "Return Label" },
    { type: "warranty_certificate", title: "Warranty Certificate" },
    { type: "refund_document", title: "Refund Note" },
    { type: "long_invoice", title: "Tax Invoice", data: { lineItems: manyItems } },
  ];

  for (const job of jobs) {
    const type = job.type === "long_invoice" ? "customer_invoice" : job.type;
    const data: RenderData = { ...base, ...job.data, title: job.title };
    const buf = await pdf.render({
      type: type as never,
      record: { type: type as never, number: data.number, status: "issued" },
      data,
    });
    const file = resolve(out, `${job.type}.pdf`);
    writeFileSync(file, buf);
    console.log(`${job.type.padEnd(22)} ${(buf.length / 1024).toFixed(1)} KB  → ${file}`);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
