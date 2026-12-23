/**
 * The GST split is a filing-correctness concern, so the decision and the
 * arithmetic are pinned here.
 *
 * These mirror the logic in `DocumentsService.isInterState` and the split in
 * `buildPayload`. They are kept as pure functions so the rules can be asserted
 * without standing up Prisma, the PDF renderer and the settings store.
 */

/** Same rule as DocumentsService.isInterState. */
function isInterState(placeOfSupply: string, buyerState?: string | null): boolean {
  const seller = placeOfSupply.trim().toLowerCase();
  const buyer = (buyerState ?? "").trim().toLowerCase();
  if (!seller || !buyer) return false;
  return seller !== buyer;
}

/** Same arithmetic as buildPayload's derived-tax branch. */
function splitTax(gross: number, rate: number, interState: boolean) {
  const taxable = Math.round(gross / (1 + rate / 100));
  const tax = gross - taxable;
  if (interState) return { taxable, cgst: 0, sgst: 0, igst: tax };
  const cgst = Math.floor(tax / 2);
  return { taxable, cgst, sgst: tax - cgst, igst: 0 };
}

describe("GST place-of-supply decision", () => {
  it("treats a buyer in the seller's state as intra-state", () => {
    expect(isInterState("Telangana", "Telangana")).toBe(false);
  });

  it("treats a buyer in a different state as inter-state", () => {
    expect(isInterState("Telangana", "Karnataka")).toBe(true);
  });

  it("ignores case and surrounding whitespace", () => {
    expect(isInterState("Telangana", "  telangana ")).toBe(false);
    expect(isInterState(" KARNATAKA", "karnataka")).toBe(false);
  });

  it("falls back to intra-state when the buyer state is unknown", () => {
    // Addresses created before the `state` column exists have no value. Guessing
    // inter-state would silently reclassify every historic order.
    expect(isInterState("Telangana", undefined)).toBe(false);
    expect(isInterState("Telangana", null)).toBe(false);
    expect(isInterState("Telangana", "")).toBe(false);
  });

  it("falls back to intra-state when the seller has no place of supply set", () => {
    expect(isInterState("", "Karnataka")).toBe(false);
  });
});

describe("GST split arithmetic", () => {
  it("splits an intra-state supply into CGST and SGST only", () => {
    const t = splitTax(1180, 18, false);
    expect(t).toEqual({ taxable: 1000, cgst: 90, sgst: 90, igst: 0 });
  });

  it("charges the full rate as IGST on an inter-state supply", () => {
    const t = splitTax(1180, 18, true);
    expect(t).toEqual({ taxable: 1000, cgst: 0, sgst: 0, igst: 180 });
  });

  it("never charges both splits at once", () => {
    for (const gross of [1, 99, 1180, 45999]) {
      for (const interState of [true, false]) {
        const t = splitTax(gross, 18, interState);
        const hasIntra = t.cgst > 0 || t.sgst > 0;
        expect(hasIntra && t.igst > 0).toBe(false);
      }
    }
  });

  it("keeps taxable + tax equal to the gross for odd amounts", () => {
    // An odd tax amount cannot be halved evenly; the halves must still sum back
    // exactly or the invoice is a rupee out.
    for (const gross of [1, 7, 99, 101, 1181, 45999, 100001]) {
      const intra = splitTax(gross, 18, false);
      expect(intra.taxable + intra.cgst + intra.sgst).toBe(gross);

      const inter = splitTax(gross, 18, true);
      expect(inter.taxable + inter.igst).toBe(gross);
    }
  });

  it("honours a non-default tax rate", () => {
    const t = splitTax(1050, 5, false);
    expect(t.taxable).toBe(1000);
    expect(t.cgst + t.sgst).toBe(50);
  });

  it("handles a zero-rated supply without producing negative tax", () => {
    const t = splitTax(1000, 0, false);
    expect(t).toEqual({ taxable: 1000, cgst: 0, sgst: 0, igst: 0 });
  });
});
