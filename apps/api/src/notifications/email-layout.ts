import type { CompanyProfile } from "../settings/company.config";

/**
 * The branded HTML shell every outbound email is rendered into.
 *
 * Email clients are roughly 2005-era browsers: Outlook renders through Word,
 * Gmail strips `<style>` blocks in some contexts, and none of them support
 * flexbox or grid reliably. So this uses table layout and inline styles
 * throughout, which looks archaic next to the rest of the codebase and is the
 * only thing that actually renders consistently.
 *
 * Everything visual comes from the company registry (Phase 1), so rebranding is
 * a settings change rather than a code change.
 */

export type EmailBlock =
  | { kind: "paragraph"; text: string }
  | { kind: "heading"; text: string }
  | { kind: "button"; label: string; href: string }
  /** Big monospaced value — one-time codes, tracking numbers. */
  | { kind: "code"; value: string; caption?: string }
  /** Label/value rows: order summaries, payment details. */
  | { kind: "facts"; rows: { label: string; value: string }[] }
  | { kind: "divider" }
  /** Coloured callout for warnings and confirmations. */
  | { kind: "notice"; tone: "info" | "warning" | "success"; text: string };

export type EmailContent = {
  /** Preheader: the grey text clients show after the subject in the inbox list. */
  preview: string;
  greeting?: string;
  blocks: EmailBlock[];
  /** Rendered small, under the main content, above the footer. */
  footnote?: string;
};

const NOTICE_COLOURS = {
  info: { bg: "#eef2ff", border: "#c7d2fe", text: "#3730a3" },
  warning: { bg: "#fef3c7", border: "#fde68a", text: "#92400e" },
  success: { bg: "#dcfce7", border: "#bbf7d0", text: "#166534" },
} as const;

/**
 * Escape text for HTML.
 *
 * Applied to every interpolated value: names, order titles and complaint
 * subjects are user-supplied, and an unescaped `<` in a product title would
 * break the layout at best and inject markup at worst.
 */
export function esc(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Only http(s) links survive into an email.
 *
 * A `javascript:` or `data:` href in a button is a phishing vector, and these
 * values can originate from settings an operator typed.
 */
function safeHref(href: string): string {
  try {
    const url = new URL(href);
    return url.protocol === "http:" || url.protocol === "https:" ? url.toString() : "#";
  } catch {
    return "#";
  }
}

function renderBlock(block: EmailBlock, brandColor: string): string {
  switch (block.kind) {
    case "heading":
      return `<tr><td style="padding:0 0 12px;font:600 20px/1.3 -apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#111827;">${esc(block.text)}</td></tr>`;

    case "paragraph":
      return `<tr><td style="padding:0 0 16px;font:400 15px/1.6 -apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#374151;">${esc(block.text)}</td></tr>`;

    case "button":
      // A table-wrapped anchor: Outlook ignores padding on inline elements, so
      // a plain padded <a> collapses to unclickable text there.
      return `<tr><td style="padding:8px 0 24px;">
        <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
          <td style="border-radius:10px;background:${brandColor};">
            <a href="${safeHref(block.href)}" style="display:inline-block;padding:13px 28px;font:600 15px/1 -apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#ffffff;text-decoration:none;border-radius:10px;">${esc(block.label)}</a>
          </td>
        </tr></table>
      </td></tr>`;

    case "code":
      return `<tr><td style="padding:4px 0 20px;">
        <div style="padding:18px;background:#f3f4f6;border:1px solid #e5e7eb;border-radius:12px;text-align:center;">
          <div style="font:700 30px/1.2 SFMono-Regular,Consolas,Menlo,monospace;letter-spacing:6px;color:#111827;">${esc(block.value)}</div>
          ${block.caption ? `<div style="margin-top:8px;font:400 13px/1.4 -apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#6b7280;">${esc(block.caption)}</div>` : ""}
        </div>
      </td></tr>`;

    case "facts":
      return `<tr><td style="padding:0 0 20px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border:1px solid #e5e7eb;border-radius:12px;overflow:hidden;">
          ${block.rows
            .map(
              (r, i) =>
                `<tr style="background:${i % 2 === 0 ? "#ffffff" : "#f9fafb"};">
                   <td style="padding:11px 16px;font:400 14px/1.4 -apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#6b7280;">${esc(r.label)}</td>
                   <td style="padding:11px 16px;font:600 14px/1.4 -apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#111827;text-align:right;">${esc(r.value)}</td>
                 </tr>`,
            )
            .join("")}
        </table>
      </td></tr>`;

    case "divider":
      return `<tr><td style="padding:4px 0 20px;"><div style="height:1px;background:#e5e7eb;"></div></td></tr>`;

    case "notice": {
      const c = NOTICE_COLOURS[block.tone];
      return `<tr><td style="padding:0 0 20px;">
        <div style="padding:14px 16px;background:${c.bg};border:1px solid ${c.border};border-radius:10px;font:400 14px/1.5 -apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:${c.text};">${esc(block.text)}</div>
      </td></tr>`;
    }
  }
}

/** Full HTML document for an email. */
export function renderEmailHtml(
  content: EmailContent,
  company: CompanyProfile,
  opts: { unsubscribeUrl?: string } = {},
): string {
  const brandColor = company.brand.primaryColor || "#7c3aed";
  const brandName = company.identity.brand || company.identity.legalName || "CogniBazaar";
  const logo = company.brand.logoFullUrl;

  // The sender's postal address is a legal requirement for commercial email in
  // most jurisdictions the storefront serves (CAN-SPAM, and the equivalent
  // under GDPR/ePrivacy), so it is assembled from the registry rather than left
  // to each template to remember.
  const reg = company.identity.registeredAddress;
  const address = [reg?.line1, reg?.line2, reg?.city, reg?.state, reg?.postalCode, reg?.country]
    .filter((part) => Boolean(part?.trim()))
    .join(", ");

  return `<!DOCTYPE html>
<html lang="en"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light">
<title>${esc(brandName)}</title>
</head>
<body style="margin:0;padding:0;background:#f3f4f6;">
<!-- Preheader: shown next to the subject in the inbox, hidden in the body.
     Without it clients preview the first visible words, which is usually the
     logo alt text. -->
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${esc(content.preview)}</div>

<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f3f4f6;">
<tr><td align="center" style="padding:32px 16px;">

  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;background:#ffffff;border-radius:16px;overflow:hidden;box-shadow:0 1px 3px rgba(0,0,0,0.08);">

    <tr><td style="padding:28px 32px 20px;border-bottom:1px solid #f3f4f6;">
      ${
        logo
          ? `<img src="${esc(logo)}" alt="${esc(brandName)}" height="28" style="display:block;height:28px;width:auto;border:0;">`
          : `<div style="font:700 20px/1 -apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:${brandColor};">${esc(brandName)}</div>`
      }
    </td></tr>

    <tr><td style="padding:28px 32px 8px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
        ${content.greeting ? `<tr><td style="padding:0 0 16px;font:400 15px/1.6 -apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#374151;">${esc(content.greeting)}</td></tr>` : ""}
        ${content.blocks.map((b) => renderBlock(b, brandColor)).join("")}
      </table>
    </td></tr>

    ${
      content.footnote
        ? `<tr><td style="padding:0 32px 24px;font:400 13px/1.5 -apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#6b7280;">${esc(content.footnote)}</td></tr>`
        : ""
    }

    <tr><td style="padding:20px 32px 28px;background:#f9fafb;border-top:1px solid #f3f4f6;">
      <div style="font:400 12px/1.6 -apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#6b7280;">
        <!-- Sender identity is a legal requirement in most jurisdictions the
             storefront serves, so it is part of the layout, not per-template. -->
        <div style="font-weight:600;color:#374151;">${esc(company.identity.legalName || brandName)}</div>
        ${address ? `<div>${esc(address)}</div>` : ""}
        ${company.contacts.supportEmail ? `<div style="margin-top:6px;">Questions? <a href="mailto:${esc(company.contacts.supportEmail)}" style="color:${brandColor};text-decoration:none;">${esc(company.contacts.supportEmail)}</a></div>` : ""}
        ${
          opts.unsubscribeUrl
            ? `<div style="margin-top:10px;"><a href="${safeHref(opts.unsubscribeUrl)}" style="color:#6b7280;text-decoration:underline;">Unsubscribe from these emails</a></div>`
            : ""
        }
      </div>
    </td></tr>

  </table>

</td></tr>
</table>
</body></html>`;
}

/**
 * Plain-text alternative.
 *
 * Not optional decoration: a message with no text/plain part scores worse with
 * spam filters and is unreadable on a watch or a screen reader that refuses
 * HTML.
 */
export function renderEmailText(content: EmailContent, company: CompanyProfile): string {
  const lines: string[] = [];
  if (content.greeting) lines.push(content.greeting, "");

  for (const block of content.blocks) {
    switch (block.kind) {
      case "heading":
        lines.push(block.text.toUpperCase(), "");
        break;
      case "paragraph":
        lines.push(block.text, "");
        break;
      case "button":
        lines.push(`${block.label}: ${block.href}`, "");
        break;
      case "code":
        lines.push(block.value, ...(block.caption ? [block.caption] : []), "");
        break;
      case "facts":
        for (const r of block.rows) lines.push(`${r.label}: ${r.value}`);
        lines.push("");
        break;
      case "notice":
        lines.push(`* ${block.text}`, "");
        break;
      case "divider":
        lines.push("—".repeat(40), "");
        break;
    }
  }

  if (content.footnote) lines.push(content.footnote, "");
  lines.push("—".repeat(40));
  lines.push(company.identity.legalName || company.identity.brand);
  if (company.contacts.supportEmail) lines.push(company.contacts.supportEmail);

  return lines.join("\n").replace(/\n{3,}/g, "\n\n").trim();
}
