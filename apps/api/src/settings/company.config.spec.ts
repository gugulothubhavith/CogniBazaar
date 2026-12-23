import {
  COMPANY_DEFAULTS,
  COMPANY_KEYS,
  deriveIdentity,
  effectiveAddress,
  entityLine,
  formatAddress,
  hasAddress,
  isCompanyKey,
  normaliseAndValidate,
  normaliseDocumentPolicy,
  normaliseIdentity,
  normaliseOfficers,
  panFromGstin,
  stateFromGstin,
  validateBanking,
  validateBrand,
  validateContacts,
  validateIdentity,
  validateOfficers,
} from "./company.config";

// A GSTIN that satisfies the documented 15-character layout:
// 2 state digits · 5 letters · 4 digits · 1 letter · 1 alnum · "Z" · 1 checksum.
const VALID_GSTIN = "29AAACC0000A1Z5";
const VALID_CIN = "U47912KA2026PTC000000";
const VALID_PAN = "AAACC0000A";

describe("company.config", () => {
  describe("isCompanyKey", () => {
    it("recognises every registry key", () => {
      for (const key of Object.values(COMPANY_KEYS)) {
        expect(isCompanyKey(key)).toBe(true);
      }
    });

    it("rejects unrelated setting keys", () => {
      expect(isCompanyKey("platform_fee")).toBe(false);
      expect(isCompanyKey("")).toBe(false);
    });
  });

  describe("normalisation", () => {
    it("returns a complete shape from an empty object", () => {
      const identity = normaliseIdentity({});
      expect(identity).toEqual(COMPANY_DEFAULTS.identity);
      expect(identity.registeredAddress.country).toBe("India");
    });

    it("returns a complete shape from null and undefined", () => {
      expect(normaliseIdentity(null)).toEqual(COMPANY_DEFAULTS.identity);
      expect(normaliseIdentity(undefined)).toEqual(COMPANY_DEFAULTS.identity);
    });

    it("upper-cases regulatory identifiers so format checks are case-insensitive", () => {
      const identity = normaliseIdentity({ gstin: "29aaacc0000a1z5", pan: "aaacc0000a" });
      expect(identity.gstin).toBe(VALID_GSTIN);
      expect(identity.pan).toBe(VALID_PAN);
    });

    it("trims whitespace and treats blank strings as unset", () => {
      const identity = normaliseIdentity({ legalName: "  Acme Pvt Ltd  ", brand: "   " });
      expect(identity.legalName).toBe("Acme Pvt Ltd");
      // Blank falls back to the default rather than blanking the brand.
      expect(identity.brand).toBe(COMPANY_DEFAULTS.identity.brand);
    });

    it("preserves partially-supplied nested addresses", () => {
      const identity = normaliseIdentity({ registeredAddress: { city: "Khammam" } });
      expect(identity.registeredAddress.city).toBe("Khammam");
      expect(identity.registeredAddress.line1).toBe("");
      expect(identity.registeredAddress.country).toBe("India");
    });

    it("keeps default officer designations when only a name is supplied", () => {
      const officers = normaliseOfficers({ grievanceOfficer: { name: "A. Sharma" } });
      expect(officers.grievanceOfficer.name).toBe("A. Sharma");
      expect(officers.grievanceOfficer.designation).toBe("Grievance Officer");
    });

    it("drops blank and non-string footer notes", () => {
      const docs = normaliseDocumentPolicy({ footerNotes: ["Keep", "", "   ", 42, null, "Also"] });
      expect(docs.footerNotes).toEqual(["Keep", "Also"]);
    });

    it("falls back to the default tax rate for out-of-range or non-numeric values", () => {
      expect(normaliseDocumentPolicy({ defaultTaxRatePct: 101 }).defaultTaxRatePct).toBe(18);
      expect(normaliseDocumentPolicy({ defaultTaxRatePct: -1 }).defaultTaxRatePct).toBe(18);
      expect(normaliseDocumentPolicy({ defaultTaxRatePct: "abc" }).defaultTaxRatePct).toBe(18);
      expect(normaliseDocumentPolicy({ defaultTaxRatePct: 0 }).defaultTaxRatePct).toBe(0);
    });
  });

  describe("validateIdentity", () => {
    it("accepts a wholly empty profile so it can be filled in over time", () => {
      expect(validateIdentity(normaliseIdentity({}))).toEqual([]);
    });

    it("accepts well-formed regulatory identifiers", () => {
      // VALID_GSTIN begins "29" (Karnataka), so the place of supply must agree.
      const identity = normaliseIdentity({
        gstin: VALID_GSTIN,
        cin: VALID_CIN,
        pan: VALID_PAN,
        placeOfSupplyState: "Karnataka",
      });
      expect(validateIdentity(identity)).toEqual([]);
    });

    it("rejects a malformed GSTIN", () => {
      const errors = validateIdentity(normaliseIdentity({ gstin: "29AAACC0000A1Z" }));
      expect(errors).toHaveLength(1);
      expect(errors[0]).toMatch(/GSTIN/);
    });

    it("rejects a malformed CIN and PAN", () => {
      expect(validateIdentity(normaliseIdentity({ cin: "NOTACIN" }))[0]).toMatch(/CIN/);
      expect(validateIdentity(normaliseIdentity({ pan: "AAACC0000" }))[0]).toMatch(/PAN/);
    });

    it("requires a place of supply once a GSTIN is set, so tax splits are correct", () => {
      // normaliseIdentity alone does not derive; validation must still catch it.
      const errors = validateIdentity(normaliseIdentity({ gstin: VALID_GSTIN }));
      expect(errors).toEqual([expect.stringMatching(/[Pp]lace of supply/)]);
    });
  });

  describe("validateContacts", () => {
    it("accepts blank contacts", () => {
      expect(validateContacts(COMPANY_DEFAULTS.contacts)).toEqual([]);
    });

    it("rejects a malformed email", () => {
      const errors = validateContacts({
        ...COMPANY_DEFAULTS.contacts,
        supportEmail: "not-an-email",
      });
      expect(errors).toEqual([expect.stringMatching(/Support email/)]);
    });

    it("requires E.164 phone numbers", () => {
      const local = validateContacts({
        ...COMPANY_DEFAULTS.contacts,
        customerCarePhone: "080 4747 0000",
      });
      expect(local).toEqual([expect.stringMatching(/E\.164/)]);

      const e164 = validateContacts({
        ...COMPANY_DEFAULTS.contacts,
        customerCarePhone: "+918041234567",
      });
      expect(e164).toEqual([]);
    });

    it("rejects a website that is not an http(s) URL", () => {
      expect(
        validateContacts({ ...COMPANY_DEFAULTS.contacts, website: "javascript:alert(1)" }),
      ).toEqual([expect.stringMatching(/Website/)]);
      expect(validateContacts({ ...COMPANY_DEFAULTS.contacts, website: "example.com" })).toEqual([
        expect.stringMatching(/Website/),
      ]);
      expect(
        validateContacts({ ...COMPANY_DEFAULTS.contacts, website: "https://example.com" }),
      ).toEqual([]);
    });
  });

  describe("validateOfficers", () => {
    it("requires a contact route for a named officer", () => {
      const officers = normaliseOfficers({ grievanceOfficer: { name: "A. Sharma" } });
      expect(validateOfficers(officers)).toEqual([
        expect.stringMatching(/Grievance officer must have an email/),
      ]);
    });

    it("accepts a named officer with an email", () => {
      const officers = normaliseOfficers({
        grievanceOfficer: { name: "A. Sharma", email: "grievance@example.com" },
      });
      expect(validateOfficers(officers)).toEqual([]);
    });

    it("does not require contact details for an unnamed officer", () => {
      expect(validateOfficers(COMPANY_DEFAULTS.officers)).toEqual([]);
    });
  });

  describe("validateBrand", () => {
    it("rejects non-hex colours", () => {
      expect(validateBrand({ ...COMPANY_DEFAULTS.brand, primaryColor: "indigo" })).toEqual([
        expect.stringMatching(/Primary colour/),
      ]);
    });

    it("accepts 3- and 6-digit hex colours", () => {
      expect(
        validateBrand({ ...COMPANY_DEFAULTS.brand, primaryColor: "#abc", accentColor: "#AABBCC" }),
      ).toEqual([]);
    });

    it("caps seal text at the width of the printed seal", () => {
      expect(validateBrand({ ...COMPANY_DEFAULTS.brand, sealText: "A".repeat(17) })).toEqual([
        expect.stringMatching(/Seal text/),
      ]);
      expect(validateBrand({ ...COMPANY_DEFAULTS.brand, sealText: "A".repeat(16) })).toEqual([]);
    });
  });

  describe("formatting helpers", () => {
    it("joins an address, skipping blank parts", () => {
      expect(
        formatAddress({
          line1: "14-3-Ba0029",
          line2: "",
          city: "Khammam",
          state: "Telangana",
          postalCode: "507002",
          country: "India",
        }),
      ).toBe("14-3-Ba0029, Khammam, Telangana, 507002, India");
    });

    it("treats a country-only address as unset", () => {
      // `country` defaults to "India"; without this guard an untouched profile
      // renders as a lone "India" in the footer and on generated invoices.
      expect(formatAddress(COMPANY_DEFAULTS.identity.registeredAddress)).toBe("");
      expect(hasAddress(COMPANY_DEFAULTS.identity.registeredAddress)).toBe(false);
    });

    it("counts an address as set once it has a locality", () => {
      const withCity = normaliseIdentity({ registeredAddress: { city: "Khammam" } });
      expect(hasAddress(withCity.registeredAddress)).toBe(true);
      expect(formatAddress(withCity.registeredAddress)).toBe("Khammam, India");
    });

    it("produces an empty entity line for a wholly unconfigured company", () => {
      expect(entityLine(COMPANY_DEFAULTS.identity)).toBe("");
    });

    it("prefers the operational address once it has a street line", () => {
      const identity = normaliseIdentity({
        registeredAddress: { line1: "Registered St" },
        operationalAddress: { line1: "Warehouse Rd" },
      });
      expect(effectiveAddress(identity).line1).toBe("Warehouse Rd");
    });

    it("falls back to the registered address when no operational one is set", () => {
      const identity = normaliseIdentity({ registeredAddress: { line1: "Registered St" } });
      expect(effectiveAddress(identity).line1).toBe("Registered St");
    });
  });

  describe("derivation from GSTIN", () => {
    it("derives the registration state from the GSTIN prefix", () => {
      expect(stateFromGstin("36AAACC0000A1Z5")).toBe("Telangana");
      expect(stateFromGstin(VALID_GSTIN)).toBe("Karnataka");
      expect(stateFromGstin("99AAACC0000A1Z5")).toBe("");
    });

    it("extracts the PAN embedded in the GSTIN", () => {
      expect(panFromGstin(VALID_GSTIN)).toBe("AAACC0000A");
      expect(panFromGstin("not-a-gstin")).toBe("");
    });

    it("fills blank fields from the GSTIN", () => {
      const v = deriveIdentity(normaliseIdentity({ gstin: "36AAACC0000A1Z5" }));
      expect(v.placeOfSupplyState).toBe("Telangana");
      expect(v.pan).toBe("AAACC0000A");
      expect(v.registeredAddress.state).toBe("Telangana");
    });

    it("never overwrites a value the administrator typed", () => {
      const v = deriveIdentity(
        normaliseIdentity({ gstin: "36AAACC0000A1Z5", placeOfSupplyState: "Kerala" }),
      );
      expect(v.placeOfSupplyState).toBe("Kerala");
    });

    it("derives jurisdiction from the registered city and state", () => {
      const v = deriveIdentity(
        normaliseIdentity({ registeredAddress: { city: "Khammam", state: "Telangana" } }),
      );
      expect(v.jurisdiction).toBe("Khammam, Telangana");
    });
  });

  describe("GSTIN cross-checks", () => {
    it("rejects a place of supply that contradicts the GSTIN state code", () => {
      // Exactly the mistake this guards: a Karnataka GSTIN with Telangana supply.
      const v = normaliseIdentity({ gstin: VALID_GSTIN, placeOfSupplyState: "Telangana" });
      expect(validateIdentity(v)).toEqual([expect.stringMatching(/registered in Karnataka/)]);
    });

    it("accepts a matching GSTIN and place of supply", () => {
      const v = normaliseIdentity({ gstin: VALID_GSTIN, placeOfSupplyState: "Karnataka" });
      expect(validateIdentity(v)).toEqual([]);
    });

    it("rejects a PAN that disagrees with the one inside the GSTIN", () => {
      const v = normaliseIdentity({
        gstin: VALID_GSTIN,
        placeOfSupplyState: "Karnataka",
        pan: "ZZZZZ9999Z",
      });
      expect(validateIdentity(v)).toEqual([expect.stringMatching(/PAN does not match/)]);
    });
  });

  describe("validateBanking", () => {
    it("accepts blank bank details", () => {
      expect(validateBanking(COMPANY_DEFAULTS.banking)).toEqual([]);
    });

    it("rejects a malformed IFSC", () => {
      expect(validateBanking({ ...COMPANY_DEFAULTS.banking, ifsc: "HDFC1001234" })).toEqual([
        expect.stringMatching(/IFSC/),
      ]);
    });

    it("requires an IFSC alongside an account number", () => {
      expect(
        validateBanking({ ...COMPANY_DEFAULTS.banking, accountNumber: "123456789012" }),
      ).toEqual([expect.stringMatching(/IFSC is required/)]);
    });

    it("accepts a complete, well-formed account", () => {
      expect(
        validateBanking({
          ...COMPANY_DEFAULTS.banking,
          accountNumber: "123456789012",
          ifsc: "HDFC0001234",
          upiId: "cognibazaar@hdfc",
        }),
      ).toEqual([]);
    });
  });

  describe("normaliseAndValidate", () => {
    it("returns the normalised value alongside its errors", () => {
      const result = normaliseAndValidate(COMPANY_KEYS.identity, { gstin: "29aaacc0000a1z5" });
      const v = result.value as { gstin: string; placeOfSupplyState: string; pan: string };
      expect(v.gstin).toBe(VALID_GSTIN);
      // Derivation fills the state and PAN from the GSTIN, so nothing is missing.
      expect(v.placeOfSupplyState).toBe("Karnataka");
      expect(v.pan).toBe("AAACC0000A");
      expect(result.errors).toEqual([]);
    });

    it("reports no errors for a fully-valid identity", () => {
      const result = normaliseAndValidate(COMPANY_KEYS.identity, {
        legalName: "Acme Technologies Private Limited",
        gstin: VALID_GSTIN,
        cin: VALID_CIN,
        pan: VALID_PAN,
        placeOfSupplyState: "Karnataka",
      });
      expect(result.errors).toEqual([]);
    });
  });
});
