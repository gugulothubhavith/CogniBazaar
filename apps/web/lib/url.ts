/**
 * Sanitize a navigation href that may originate from admin-controlled content
 * (CMS banners, campaign CTAs). Only root-relative paths and absolute http(s)
 * URLs are allowed; anything else — notably `javascript:` and `data:` URLs —
 * collapses to "#" so a malicious link can never execute script when clicked.
 */
export function safeHref(href: string | null | undefined): string {
  if (!href) return "#";
  const trimmed = href.trim();
  // Root-relative path (but not protocol-relative "//host") or absolute http(s).
  if (/^\/(?!\/)/.test(trimmed) || /^https?:\/\//i.test(trimmed)) return trimmed;
  return "#";
}
