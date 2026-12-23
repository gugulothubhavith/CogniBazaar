import { describe, expect, test } from "vitest";
import { jsonLd } from "./json-ld";

// Built rather than written literally — a literal U+2028 would terminate the
// source line it appears on, which is the whole reason jsonLd escapes them.
const LINE_SEP = String.fromCharCode(0x2028);
const PARA_SEP = String.fromCharCode(0x2029);

describe("jsonLd", () => {
  test("escapes < so a payload cannot close the surrounding script tag", () => {
    const out = jsonLd({ name: "</script><img src=x onerror=alert(1)>" });

    expect(out).not.toContain("</script");
    expect(out).toContain("\\u003c");
  });

  test("escapes the JS line terminators that are legal inside JSON strings", () => {
    const out = jsonLd({ name: `a${LINE_SEP}b${PARA_SEP}c` });

    expect(out).not.toContain(LINE_SEP);
    expect(out).not.toContain(PARA_SEP);
    expect(out).toContain("\\u2028");
    expect(out).toContain("\\u2029");
  });

  test("escaping is transparent — the payload parses back unchanged", () => {
    const payload = {
      "@context": "https://schema.org",
      name: `</script> & <b>bold</b> ${LINE_SEP} tail`,
    };

    expect(JSON.parse(jsonLd(payload))).toEqual(payload);
  });

  test("leaves ordinary content alone", () => {
    expect(JSON.parse(jsonLd({ q: "How do returns work?" }))).toEqual({
      q: "How do returns work?",
    });
  });
});
