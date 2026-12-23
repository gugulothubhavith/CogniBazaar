import { describe, expect, it } from "vitest";
import { canonicalShareUrl, nativeSharePayload, shareTargets } from "@/lib/share";

const BASE = "https://cognibazaar.dev/product/abc123";

describe("canonicalShareUrl", () => {
  it("leaves a clean product URL alone", () => {
    expect(canonicalShareUrl(BASE)).toBe(BASE);
  });

  it("strips the admin preview parameters", () => {
    // Sharing from inside the admin's preview iframe would otherwise send a link
    // that opens in the operator's chosen theme with preview mode on.
    expect(canonicalShareUrl(`${BASE}?preview=1&theme=dark&r=7`)).toBe(BASE);
  });

  it("strips inbound campaign attribution", () => {
    // Forwarding the sharer's utm_* would credit their campaign for every visit
    // that comes from the share.
    expect(
      canonicalShareUrl(`${BASE}?utm_source=newsletter&utm_medium=email&fbclid=xyz`),
    ).toBe(BASE);
  });

  it("keeps parameters that describe what is being shared", () => {
    // A link to a specific variant is the point of sharing.
    const shared = canonicalShareUrl(`${BASE}?variant=256gb&colour=midnight&utm_source=x`);
    expect(shared).toContain("variant=256gb");
    expect(shared).toContain("colour=midnight");
    expect(shared).not.toContain("utm_source");
  });

  it("drops the fragment, which is just where the sharer was scrolled", () => {
    expect(canonicalShareUrl(`${BASE}#reviews`)).toBe(BASE);
  });

  it("leaves no dangling question mark when every parameter is removed", () => {
    // "…/abc123?" is an ugly link and a different string from the canonical one.
    expect(canonicalShareUrl(`${BASE}?preview=1`)).toBe(BASE);
    expect(canonicalShareUrl(`${BASE}?preview=1`)).not.toContain("?");
  });

  it("is case-insensitive about parameter names", () => {
    expect(canonicalShareUrl(`${BASE}?UTM_Source=x&Preview=1`)).toBe(BASE);
  });

  it("hands back anything it cannot parse rather than returning something broken", () => {
    expect(canonicalShareUrl("not a url")).toBe("not a url");
  });
});

describe("shareTargets", () => {
  const targets = shareTargets({
    url: BASE,
    title: "Widget & Co. #1 — 50% off",
    price: "₹1,199",
  });

  it("offers the platforms people actually use", () => {
    expect(targets.map((t) => t.key)).toEqual(["whatsapp", "x", "facebook", "telegram", "email"]);
  });

  it("never embeds the raw title, whose & and # would truncate the message", () => {
    // Unencoded, "Widget & Co. #1" ends the parameter at "&" and starts a
    // fragment at "#", so the shared text silently becomes "Widget ".
    for (const target of targets) {
      expect({ key: target.key, raw: target.href.includes("Co. #1") }).toEqual({
        key: target.key,
        raw: false,
      });
    }
  });

  it("percent-encodes the title everywhere it is carried", () => {
    // Facebook's sharer is deliberately excluded: it accepts only `u`, so there
    // is no title in the link at all. Asserting otherwise would be asserting a
    // parameter Facebook ignores.
    const carriesTitle = targets.filter((t) => t.key !== "facebook");
    for (const target of carriesTitle) {
      expect({ key: target.key, encodedHash: target.href.includes("%23") }).toEqual({
        key: target.key,
        encodedHash: true,
      });
    }
  });

  it("sends Facebook only the URL", () => {
    const fb = targets.find((t) => t.key === "facebook");
    expect(new URL(fb?.href ?? "").searchParams.get("u")).toBe(BASE);
    expect([...new URL(fb?.href ?? "").searchParams.keys()]).toEqual(["u"]);
  });

  it("encodes the URL rather than embedding it raw", () => {
    const fb = targets.find((t) => t.key === "facebook");
    expect(fb?.href).toContain(encodeURIComponent(BASE));
    // A raw "https://" inside a query value could be read as a redirect target.
    expect(fb?.href.replace("https://www.facebook.com/sharer/sharer.php?u=", "")).not.toContain(
      "https://",
    );
  });

  it("puts the link inside the message for WhatsApp, which has no url parameter", () => {
    const wa = targets.find((t) => t.key === "whatsapp");
    expect(wa?.href.startsWith("https://wa.me/?text=")).toBe(true);
    expect(wa?.href).toContain(encodeURIComponent(BASE));
  });

  it("only ever produces https or mailto links", () => {
    for (const target of targets) {
      const scheme = new URL(target.href).protocol;
      expect({ key: target.key, scheme }).toEqual({
        key: target.key,
        scheme: target.key === "email" ? "mailto:" : "https:",
      });
    }
  });

  it("omits the price cleanly when there is not one", () => {
    const noPrice = shareTargets({ url: BASE, title: "Plain widget" });
    const wa = noPrice.find((t) => t.key === "whatsapp");
    expect(wa?.href).not.toContain("undefined");
    expect(wa?.href).not.toContain("—");
  });
});

describe("nativeSharePayload", () => {
  it("keeps the URL out of the text so it is not shown twice", () => {
    // Every Web Share implementation renders `url` itself. Repeating it inside
    // `text` produces a message containing the link twice.
    const payload = nativeSharePayload({ url: BASE, title: "Widget", price: "₹99" });
    expect(payload.url).toBe(BASE);
    expect(payload.text).not.toContain(BASE);
  });

  it("includes the price in the text when there is one", () => {
    expect(nativeSharePayload({ url: BASE, title: "Widget", price: "₹99" }).text).toBe(
      "Widget — ₹99",
    );
  });

  it("falls back to just the title without a price", () => {
    expect(nativeSharePayload({ url: BASE, title: "Widget" }).text).toBe("Widget");
  });
});
