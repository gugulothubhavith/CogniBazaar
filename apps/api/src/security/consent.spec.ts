import {
  CATEGORY_INFO,
  CONSENT_CATEGORIES,
  CONSENT_POLICY_VERSION,
  acceptAll,
  defaultChoices,
  isCurrent,
  normaliseChoices,
  regimeFor,
  rejectAll,
} from "./consent";

describe("regimeFor", () => {
  it("treats EEA countries as opt-in", () => {
    for (const c of ["DE", "FR", "IE", "NL", "ES"]) {
      expect({ c, regime: regimeFor(c) }).toEqual({ c, regime: "opt_in" });
    }
  });

  it("treats the UK and Switzerland as opt-in", () => {
    expect(regimeFor("GB")).toBe("opt_in");
    expect(regimeFor("CH")).toBe("opt_in");
  });

  it("treats India, Brazil and Canada as opt-in", () => {
    // DPDP, LGPD and PIPEDA are all narrower than the US model.
    expect(regimeFor("IN")).toBe("opt_in");
    expect(regimeFor("BR")).toBe("opt_in");
    expect(regimeFor("CA")).toBe("opt_in");
  });

  it("treats the US as opt-out", () => {
    expect(regimeFor("US")).toBe("opt_out");
  });

  it("defaults an unknown country to opt-in, the stricter option", () => {
    // Guessing opt-out for an unrecognised visitor would run analytics on
    // somebody the law says must be asked first, and that cannot be undone.
    expect(regimeFor(null)).toBe("opt_in");
    expect(regimeFor(undefined)).toBe("opt_in");
    expect(regimeFor("")).toBe("opt_in");
    expect(regimeFor("ZZ")).toBe("opt_in");
  });

  it("is case-insensitive and tolerates whitespace", () => {
    expect(regimeFor(" de ")).toBe("opt_in");
    expect(regimeFor("us")).toBe("opt_out");
  });
});

describe("defaultChoices", () => {
  it("runs nothing but essentials under opt-in", () => {
    expect(defaultChoices("opt_in")).toEqual({
      essential: true,
      functional: false,
      analytics: false,
      marketing: false,
    });
  });

  it("permits analytics under opt-out", () => {
    expect(defaultChoices("opt_out").analytics).toBe(true);
  });

  it("never enables marketing by default, in any regime", () => {
    // Sharing data for advertising is the thing consumers are entitled to
    // refuse even under opt-out rules, so it is never pre-ticked.
    expect(defaultChoices("opt_in").marketing).toBe(false);
    expect(defaultChoices("opt_out").marketing).toBe(false);
  });

  it("always keeps essentials on", () => {
    expect(defaultChoices("opt_in").essential).toBe(true);
    expect(defaultChoices("opt_out").essential).toBe(true);
  });
});

describe("acceptAll / rejectAll", () => {
  it("accept turns everything on", () => {
    expect(Object.values(acceptAll()).every(Boolean)).toBe(true);
  });

  it("reject leaves only essentials", () => {
    expect(rejectAll()).toEqual({
      essential: true,
      functional: false,
      analytics: false,
      marketing: false,
    });
  });
});

describe("normaliseChoices", () => {
  it("keeps essentials on however the payload arrives", () => {
    // A client cannot switch off the cookies that make the cart work by
    // sending essential:false.
    expect(normaliseChoices({ essential: false }).essential).toBe(true);
  });

  it("treats anything other than true as false", () => {
    // Guards against "false", 0 and null being read as truthy opt-ins.
    expect(normaliseChoices({ analytics: "true", marketing: 1, functional: null })).toEqual({
      essential: true,
      functional: false,
      analytics: false,
      marketing: false,
    });
  });

  it("ignores unknown categories", () => {
    const out = normaliseChoices({ analytics: true, tracking_everything: true });
    expect(Object.keys(out).sort()).toEqual([...CONSENT_CATEGORIES].sort());
  });

  it("survives a non-object payload", () => {
    expect(normaliseChoices(null)).toEqual(rejectAll());
    expect(normaliseChoices("yes")).toEqual(rejectAll());
    expect(normaliseChoices(undefined)).toEqual(rejectAll());
  });
});

describe("isCurrent", () => {
  const choices = rejectAll();

  it("accepts a record at the current version", () => {
    expect(isCurrent({ version: CONSENT_POLICY_VERSION, choices, decidedAt: "" })).toBe(true);
  });

  it("rejects a record from an older policy, forcing re-consent", () => {
    // This is what makes "ask again on a material change" actually happen.
    expect(isCurrent({ version: CONSENT_POLICY_VERSION - 1, choices, decidedAt: "" })).toBe(false);
  });

  it("rejects a missing record", () => {
    expect(isCurrent(null)).toBe(false);
    expect(isCurrent(undefined)).toBe(false);
  });
});

describe("category descriptions", () => {
  it("documents every category exactly once", () => {
    expect(CATEGORY_INFO.map((c) => c.key).sort()).toEqual([...CONSENT_CATEGORIES].sort());
  });

  it("marks only essential as required", () => {
    expect(CATEGORY_INFO.filter((c) => c.required).map((c) => c.key)).toEqual(["essential"]);
  });

  it("explains each category concretely rather than in boilerplate", () => {
    for (const c of CATEGORY_INFO) {
      expect({ key: c.key, described: c.description.length > 60 }).toEqual({ key: c.key, described: true });
      expect({ key: c.key, examples: c.examples.length > 0 }).toEqual({ key: c.key, examples: true });
      // "improve your experience" is the exact non-explanation regulators
      // single out, so it is banned outright.
      expect({ key: c.key, vague: /improve your experience/i.test(c.description) }).toEqual({
        key: c.key,
        vague: false,
      });
    }
  });
});
