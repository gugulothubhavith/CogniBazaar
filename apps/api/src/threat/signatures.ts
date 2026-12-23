// Attack signatures + bounded payload scanner for the Threat Response Engine.
// Pure functions — no I/O, safe to call on the request hot-path.

/** Common SQL injection signatures. */
export const SQLI_PATTERNS: RegExp[] = [
  /\b(union\s+select|select\s+.*\s+from|insert\s+into|drop\s+table|delete\s+from|update\s+.*\s+set)\b/i,
  /(;\s*--|'\s+or\s+'1'\s*=\s*'1|"\s+or\s+"1"\s*=\s*"1|\bor\b\s+1\s*=\s*1|\band\b\s+1\s*=\s*1)/i,
  /(xp_cmdshell|information_schema|sysobjects|pg_sleep\s*\(|sleep\s*\(|benchmark\s*\(|waitfor\s+delay)/i,
  /(\bunion\b.*\bselect\b|\bselect\b.*\bfrom\b.*\bwhere\b.*=)/i,
];

/** Cross-site scripting signatures. */
export const XSS_PATTERNS: RegExp[] = [
  /(<script\b|<\/script>|onerror\s*=|onload\s*=|onmouseover\s*=|onclick\s*=)/i,
  /(javascript:\s*|<iframe\b|<svg\b[^>]*\bon\w+|document\.cookie|document\.write|window\.location)/i,
  /(<img[^>]+src\s*=\s*["']?\s*javascript|eval\s*\(|expression\s*\(|<object\b|<embed\b)/i,
];

/** Path traversal / local file inclusion signatures. */
export const PATH_TRAVERSAL: RegExp[] = [
  /(\.\.\/|\.\.\\|%2e%2e%2f|%2e%2e\/|\.\.%2f|%252e%252e)/i,
  /(\/etc\/passwd|\/etc\/shadow|\/proc\/self|c:\\windows|c:\/windows|boot\.ini|win\.ini)/i,
];

/** Test SQLI then XSS then traversal — return first hit. */
export function scanString(s: string): { kind: string; pattern: string } | null {
  for (const re of SQLI_PATTERNS) if (re.test(s)) return { kind: "sqli", pattern: re.source };
  for (const re of XSS_PATTERNS) if (re.test(s)) return { kind: "xss", pattern: re.source };
  for (const re of PATH_TRAVERSAL) if (re.test(s)) return { kind: "path_traversal", pattern: re.source };
  return null;
}

// Bound the scan so a hostile/huge/circular payload can never hang the hot-path.
const MAX_TOTAL_CHARS = 20_000;
const MAX_DEPTH = 6;

/**
 * Walk string values in the given object map (e.g. { query, body }) and return
 * the first signature hit. Defensive & bounded against huge / circular inputs.
 */
export function scanPayload(parts: Record<string, unknown>): { kind: string; field: string; pattern: string } | null {
  let scanned = 0;
  const seen = new Set<unknown>();

  const walk = (value: unknown, path: string, depth: number): { kind: string; field: string; pattern: string } | null => {
    if (depth > MAX_DEPTH || scanned >= MAX_TOTAL_CHARS) return null;

    if (typeof value === "string") {
      const slice = value.length > MAX_TOTAL_CHARS ? value.slice(0, MAX_TOTAL_CHARS) : value;
      scanned += slice.length;
      const hit = scanString(slice);
      return hit ? { kind: hit.kind, field: path || "(root)", pattern: hit.pattern } : null;
    }

    if (value && typeof value === "object") {
      if (seen.has(value)) return null; // circular guard
      seen.add(value);
      if (Array.isArray(value)) {
        for (let i = 0; i < value.length; i++) {
          if (scanned >= MAX_TOTAL_CHARS) return null;
          const hit = walk(value[i], `${path}[${i}]`, depth + 1);
          if (hit) return hit;
        }
        return null;
      }
      for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
        if (scanned >= MAX_TOTAL_CHARS) return null;
        const hit = walk(v, path ? `${path}.${k}` : k, depth + 1);
        if (hit) return hit;
      }
    }
    return null;
  };

  return walk(parts, "", 0);
}
