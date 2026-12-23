import {
  normaliseBanking,
  normaliseBrand,
  normaliseContacts,
  normaliseDocumentPolicy,
  normaliseIdentity,
  normaliseOfficers,
} from "../settings/company.config";
import { type EmailContent, esc, renderEmailHtml, renderEmailText } from "./email-layout";
import { EMAIL_TEMPLATES, TEMPLATE_KEYS } from "./email-templates";

// Built through the same normalisers the service uses, so the fixture is a real
// CompanyProfile rather than a hand-written shape that could drift from it.
const company = {
  identity: normaliseIdentity({
    brand: "CogniBazaar",
    legalName: "CogniBazaar Technologies Private Limited",
    registeredAddress: {
      line1: "Level 8, Cyber Gateway",
      line2: "HITEC City",
      city: "Hyderabad",
      state: "Telangana",
      postalCode: "500081",
      country: "India",
    },
  }),
  banking: normaliseBanking({}),
  contacts: normaliseContacts({ supportEmail: "support@cognibazaar.com" }),
  officers: normaliseOfficers({}),
  brand: normaliseBrand({ primaryColor: "#7c3aed", logoFullUrl: "" }),
  documents: normaliseDocumentPolicy({}),
};

const simple: EmailContent = {
  preview: "A preview line",
  greeting: "Hi Priya,",
  blocks: [{ kind: "paragraph", text: "Hello there." }],
};

describe("esc", () => {
  it("escapes every character that could break out of markup", () => {
    expect(esc(`<script>"x"&'y'</script>`)).toBe(
      "&lt;script&gt;&quot;x&quot;&amp;&#39;y&#39;&lt;/script&gt;",
    );
  });

  it("renders null and undefined as empty, not as the word", () => {
    expect(esc(null)).toBe("");
    expect(esc(undefined)).toBe("");
  });
});

describe("renderEmailHtml", () => {
  it("produces a full document", () => {
    const html = renderEmailHtml(simple, company);
    expect(html).toContain("<!DOCTYPE html>");
    expect(html).toContain("</html>");
  });

  it("includes the preheader so the inbox preview is not the logo alt text", () => {
    expect(renderEmailHtml(simple, company)).toContain("A preview line");
  });

  it("carries the legal entity and postal address required of commercial email", () => {
    const html = renderEmailHtml(simple, company);
    expect(html).toContain("CogniBazaar Technologies Private Limited");
    expect(html).toContain("Level 8, Cyber Gateway");
    expect(html).toContain("Hyderabad");
    expect(html).toContain("500081");
  });

  it("escapes user-supplied values in the body", () => {
    // A product title or a customer name containing markup must not be able to
    // restructure the email.
    const html = renderEmailHtml(
      { ...simple, blocks: [{ kind: "paragraph", text: '<img src=x onerror="alert(1)">' }] },
      company,
    );
    expect(html).not.toContain("<img src=x");
    expect(html).toContain("&lt;img src=x");
  });

  it("neutralises a javascript: button href", () => {
    // Button targets can come from operator-edited settings, so a hostile
    // scheme must not survive into a recipient's inbox.
    const html = renderEmailHtml(
      { ...simple, blocks: [{ kind: "button", label: "Click", href: "javascript:alert(1)" }] },
      company,
    );
    expect(html).not.toContain("javascript:");
    expect(html).toContain('href="#"');
  });

  it("keeps ordinary https links intact", () => {
    const html = renderEmailHtml(
      { ...simple, blocks: [{ kind: "button", label: "Go", href: "https://example.com/x?a=1" }] },
      company,
    );
    expect(html).toContain("https://example.com/x?a=1");
  });

  it("uses table layout, which is the only thing Outlook renders reliably", () => {
    expect(renderEmailHtml(simple, company)).toContain('role="presentation"');
  });

  it("renders the unsubscribe link only when one is supplied", () => {
    expect(renderEmailHtml(simple, company)).not.toContain("Unsubscribe");
    expect(
      renderEmailHtml(simple, company, { unsubscribeUrl: "https://example.com/u" }),
    ).toContain("Unsubscribe");
  });

  it("falls back to the brand name when no logo is configured", () => {
    expect(renderEmailHtml(simple, company)).toContain("CogniBazaar");
  });
});

describe("renderEmailText", () => {
  it("renders every block kind without leaving markup behind", () => {
    const text = renderEmailText(
      {
        preview: "p",
        greeting: "Hi,",
        blocks: [
          { kind: "heading", text: "Order confirmed" },
          { kind: "paragraph", text: "Thanks." },
          { kind: "button", label: "Track", href: "https://example.com/t" },
          { kind: "code", value: "482913", caption: "Expires soon" },
          { kind: "facts", rows: [{ label: "Total", value: "₹1,200" }] },
          { kind: "notice", tone: "info", text: "Heads up." },
          { kind: "divider" },
        ],
      },
      company,
    );
    expect(text).toContain("ORDER CONFIRMED");
    expect(text).toContain("Track: https://example.com/t");
    expect(text).toContain("482913");
    expect(text).toContain("Total: ₹1,200");
    expect(text).not.toContain("<");
  });

  it("ends with the sender identity", () => {
    expect(renderEmailText(simple, company)).toContain("CogniBazaar Technologies Private Limited");
  });
});

describe("template catalogue", () => {
  it("renders every template from its own sample values", () => {
    for (const key of TEMPLATE_KEYS) {
      const t = EMAIL_TEMPLATES[key];
      const content = t.build(t.sample);
      const html = renderEmailHtml(content, company);
      const text = renderEmailText(content, company);

      expect({ key, subject: t.subject(t.sample).length > 0 }).toEqual({ key, subject: true });
      expect({ key, blocks: content.blocks.length > 0 }).toEqual({ key, blocks: true });
      expect({ key, html: html.includes("<!DOCTYPE html>") }).toEqual({ key, html: true });
      expect({ key, text: text.length > 0 }).toEqual({ key, text: true });
    }
  });

  it("leaves no unsubstituted placeholder in any rendered subject or body", () => {
    // A template referencing a value its sample doesn't provide would ship
    // "Hi undefined," to a real customer.
    for (const key of TEMPLATE_KEYS) {
      const t = EMAIL_TEMPLATES[key];
      const rendered = [t.subject(t.sample), renderEmailText(t.build(t.sample), company)].join(" ");
      expect({ key, undefined: rendered.includes("undefined") }).toEqual({ key, undefined: false });
      expect({ key, placeholder: /\$\{/.test(rendered) }).toEqual({ key, placeholder: false });
    }
  });

  it("gives every template a preview line for the inbox list", () => {
    for (const key of TEMPLATE_KEYS) {
      const content = EMAIL_TEMPLATES[key].build(EMAIL_TEMPLATES[key].sample);
      expect({ key, preview: content.preview.length > 0 }).toEqual({ key, preview: true });
    }
  });

  it("never puts a temporary password in the staff invitation", () => {
    // The account and its password must travel by different channels; sending
    // both in one email makes a single compromised inbox a full compromise.
    const t = EMAIL_TEMPLATES.staff_invite;
    const body = renderEmailText(t.build(t.sample), company).toLowerCase();
    expect(body).not.toContain("temporary password:");
    expect(body).toContain("set a new password");
  });

  it("promises no delivery date on order emails", () => {
    // The platform has no owned logistics, so a date would be a promise it
    // cannot keep — estimates come from the courier.
    const t = EMAIL_TEMPLATES.order_placed;
    const body = renderEmailText(t.build(t.sample), company).toLowerCase();
    expect(body).toContain("courier");
    expect(body).not.toMatch(/delivered (by|on) \d/);
  });

  it("classifies credential emails as security, not marketing", () => {
    // Category drives whether a send respects marketing opt-outs. A one-time
    // code suppressed by an unsubscribe would lock someone out of their account.
    for (const key of ["otp", "password_reset", "password_changed", "security_alert"] as const) {
      expect({ key, category: EMAIL_TEMPLATES[key].category }).toEqual({ key, category: "security" });
    }
  });
});
