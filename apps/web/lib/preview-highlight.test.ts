import { describe, expect, it } from "vitest";
import {
  MAX_HIGHLIGHTS,
  buildHighlightParam,
  isPreviewRequest,
  parseHighlightIds,
} from "@/lib/preview-highlight";

describe("parseHighlightIds", () => {
  it("accepts well-formed tokens", () => {
    expect(parseHighlightIds("ad:clx123,banner:abc_1")).toEqual(["ad:clx123", "banner:abc_1"]);
  });

  it("returns nothing for absent or empty input", () => {
    expect(parseHighlightIds(null)).toEqual([]);
    expect(parseHighlightIds(undefined)).toEqual([]);
    expect(parseHighlightIds("")).toEqual([]);
    expect(parseHighlightIds("   ")).toEqual([]);
  });

  it("tolerates surrounding whitespace", () => {
    expect(parseHighlightIds(" ad:a , ad:b ")).toEqual(["ad:a", "ad:b"]);
  });

  it("de-duplicates", () => {
    expect(parseHighlightIds("ad:a,ad:a,ad:b")).toEqual(["ad:a", "ad:b"]);
  });

  it("drops anything that is not <type>:<id>", () => {
    expect(parseHighlightIds("noseparator")).toEqual([]);
    expect(parseHighlightIds(":leading")).toEqual([]);
    expect(parseHighlightIds("trailing:")).toEqual([]);
    expect(parseHighlightIds("Ad:uppercase-type")).toEqual([]);
    expect(parseHighlightIds("ad:a,,ad:b")).toEqual(["ad:a", "ad:b"]);
  });

  it("rejects tokens carrying selector or markup metacharacters", () => {
    // This parameter comes off a query string. Each of these is a shape that
    // would matter if the value were ever interpolated into a selector or into
    // HTML, so none of them is allowed through in the first place.
    const hostile = [
      'ad:a"]',
      "ad:a']",
      "ad:*",
      "ad:a b",
      "ad:<img src=x onerror=alert(1)>",
      "ad:a);color:red",
      "ad:a\\",
      "ad:a#b",
      "ad:a.b",
      "script:alert(1)",
    ];
    for (const token of hostile) {
      expect({ token, parsed: parseHighlightIds(token) }).toEqual({ token, parsed: [] });
    }
  });

  it("keeps the valid tokens when mixed with invalid ones", () => {
    expect(parseHighlightIds('ad:good,ad:bad"],ad:alsogood')).toEqual(["ad:good", "ad:alsogood"]);
  });

  it("caps the number honoured so a long URL cannot force a huge DOM sweep", () => {
    const many = Array.from({ length: 200 }, (_, i) => `ad:id${i}`).join(",");
    expect(parseHighlightIds(many)).toHaveLength(MAX_HIGHLIGHTS);
  });
});

describe("buildHighlightParam", () => {
  it("joins valid ids", () => {
    expect(buildHighlightParam(["ad:a", "ad:b"])).toBe("ad:a,ad:b");
  });

  it("returns empty string for nothing to highlight, so callers can append blindly", () => {
    // A trailing "&highlight=" would make the storefront parse an empty value on
    // every preview load.
    expect(buildHighlightParam([])).toBe("");
    expect(buildHighlightParam(["not valid"])).toBe("");
  });

  it("round-trips through the parser", () => {
    const ids = ["ad:clx1", "banner:clx2"];
    expect(parseHighlightIds(buildHighlightParam(ids))).toEqual(ids);
  });

  it("caps output at the same limit as the parser", () => {
    const many = Array.from({ length: 100 }, (_, i) => `ad:id${i}`);
    expect(buildHighlightParam(many).split(",")).toHaveLength(MAX_HIGHLIGHTS);
  });
});

describe("isPreviewRequest", () => {
  it("is true only for preview=1", () => {
    expect(isPreviewRequest(new URLSearchParams("preview=1"))).toBe(true);
    expect(isPreviewRequest(new URLSearchParams("preview=0"))).toBe(false);
    expect(isPreviewRequest(new URLSearchParams("preview=true"))).toBe(false);
    expect(isPreviewRequest(new URLSearchParams(""))).toBe(false);
  });

  it("gates highlighting, so a shared link with a stray parameter shows nothing", () => {
    // canonicalShareUrl strips both, but a hand-pasted URL might carry one.
    const shared = new URLSearchParams("highlight=ad:a");
    expect(isPreviewRequest(shared)).toBe(false);
  });
});
