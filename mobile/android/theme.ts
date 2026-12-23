import Constants from "expo-constants";

// Android emulator reaches the host machine's API via 10.0.2.2 (see app.json).
export const API = (Constants.expoConfig?.extra?.apiUrl as string) ?? "http://10.0.2.2:4000";
export const RELEASE_PLATFORM = (Constants.expoConfig?.extra?.releasePlatform as string) ?? "android";
export const APP_VERSION = Constants.expoConfig?.version ?? "1.4.0";

export type Variant = { name: string; options: string[] };

export type Product = {
  id: string;
  title: string;
  brand: string;
  emoji: string;
  price: number;
  mrp: number;
  discountPct: number;
  rating: number;
  // Optional — present on the catalog/detail endpoints, used by the product screen.
  subcategory?: string;
  ratingCount?: number;
  stock?: number;
  inStock?: boolean;
  highlights?: string[];
  variants?: Variant[];
};

export type Release = { version: string; mandatory: boolean; notes?: string };

export type CartItem = { product: Product; qty: number };

export const inr = (n: number) => `₹${n.toLocaleString("en-IN")}`;

// Shared theme tokens (kept in sync with the original App.tsx palette).
export const colors = {
  bg: "#0a0a12",
  card: "#13131c",
  cardBorder: "#23232e",
  text: "#f4f4f8",
  textMuted: "#8b8b9a",
  textBright: "#fff",
  accent: "#a78bfa",
  primary: "#7C3AED",
  success: "#34d399",
  error: "#f87171",
};

// Colour name → swatch hex (mirrors the web storefront), used to render the
// colour selector on the product screen from a "Color" variant axis.
export const NAMED_COLORS: Record<string, string> = {
  black: "#111114",
  "midnight black": "#0b0b10",
  "space grey": "#4b4f56",
  "space gray": "#4b4f56",
  graphite: "#3a3a3c",
  silver: "#d8dadc",
  white: "#f5f5f7",
  starlight: "#f0ead6",
  gold: "#e6c178",
  "rose gold": "#e7bcb0",
  blue: "#2f6fed",
  "navy blue": "#1f2a52",
  green: "#3a7d44",
  red: "#d5232f",
  purple: "#7c3aed",
  yellow: "#f5c518",
  orange: "#f0801a",
  pink: "#ec4899",
  grey: "#8b8b9a",
  gray: "#8b8b9a",
  beige: "#dcccb4",
  brown: "#6b4a32",
  maroon: "#5a1a2b",
  teal: "#0d9488",
  titanium: "#878681",
};

export const hexForColor = (name: string): string =>
  NAMED_COLORS[name.trim().toLowerCase()] ?? "#8b8b9a";

// ── Enterprise documents & verification (mirrors apps/web/lib/api.ts) ──
// The storefront added a public document-verification portal and signed
// invoices/AWB labels/certificates. The verify endpoint is public (no auth),
// so it ports cleanly to the native app.

export type EnterpriseDoc = {
  id: string;
  number: string;
  type: string;
  title: string;
  status: string;
  issuedAt: string;
  verifyHash: string;
  orderId: string | null;
};

export type VerificationResult = {
  valid: boolean;
  type?: string;
  number?: string;
  issuedAt?: string;
  status?: string;
  signatureValid?: boolean;
  order?: { id: string; status: string } | null;
  seller?: string | null;
  customer?: string | null;
  total?: number | null;
  verifiedAt?: string;
};

// Human label for a DocumentRecord.type.
export const DOC_TYPE_LABELS: Record<string, string> = {
  customer_invoice: "Customer Invoice",
  seller_invoice: "Seller Invoice",
  package_invoice: "Package Invoice",
  gst_invoice: "GST Invoice",
  credit_note: "Credit Note",
  debit_note: "Debit Note",
  shipping_label: "Shipping Label",
  awb_label: "AWB Label",
  return_label: "Return Label",
  refund_document: "Refund Document",
  warranty_certificate: "Warranty Certificate",
};

// Public document verification — confirms a scanned/typed code is authentic and
// its digital signature is intact. No authentication required.
export async function verifyDocument(hash: string): Promise<VerificationResult> {
  const res = await fetch(`${API}/api/verify/${encodeURIComponent(hash.trim())}`);
  if (!res.ok) throw new Error(`Verification failed (${res.status})`);
  return (await res.json()) as VerificationResult;
}

// Direct link to a document PDF (opened via Linking; requires the owner's auth
// in a future signed-in build).
export const documentPdfUrl = (id: string) => `${API}/api/documents/${id}/pdf`;
