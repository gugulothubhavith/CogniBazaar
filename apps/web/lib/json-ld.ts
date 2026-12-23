/**
 * Serialize a JSON-LD payload for embedding in a `<script type="application/ld+json">`.
 *
 * `JSON.stringify` alone is not safe here. Inside a `<script>` element the HTML
 * parser looks for the literal `</script`, so a string containing one closes the
 * tag early and everything after it is parsed as markup — the classic JSON-LD
 * XSS. `JSON.stringify` has no reason to escape `<`, so it happily emits it.
 *
 * Escaping `<` to its `<` form is invisible to JSON parsers (it decodes back
 * to the same string) but leaves nothing the HTML parser will act on.
 *
 * Today's callers pass our own static content, so this is not currently
 * exploitable — it is here so it stays that way once any of this structured data
 * is sourced from the CMS, a seller, or a review.
 */

/**
 * U+2028 LINE SEPARATOR and U+2029 PARAGRAPH SEPARATOR are legal inside a JSON
 * string but are line terminators in the JavaScript grammar, so an unescaped one
 * truncates the statement it appears in.
 *
 * They are built with `String.fromCharCode` rather than written literally
 * because a literal one in this file would terminate this module's own source
 * line — which is the very hazard being guarded against.
 */
const LINE_SEP = String.fromCharCode(0x2028);
const PARA_SEP = String.fromCharCode(0x2029);
const SEPARATORS = new RegExp(`[${LINE_SEP}${PARA_SEP}]`, "g");

export function jsonLd(payload: unknown): string {
  return JSON.stringify(payload)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(SEPARATORS, (c) => (c === LINE_SEP ? "\\u2028" : "\\u2029"));
}
