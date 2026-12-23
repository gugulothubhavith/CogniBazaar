/**
 * Human name for a signed-in device, derived from its user agent.
 *
 * This is what someone reads in "Devices & sessions" when deciding whether a
 * session is theirs, so the ordering of these tests is the whole point rather
 * than a detail:
 *
 *  - An iOS user agent contains the literal string "like Mac OS X". Testing for
 *    macOS first labelled every iPhone "Safari on macOS", which is precisely the
 *    kind of wrong that makes someone dismiss a real intrusion as their own
 *    laptop.
 *  - An Android user agent contains "Linux" for the same reason.
 *  - Chrome and Edge both send "Safari" in their token soup, and Edge also sends
 *    "Chrome", so the most specific marker has to win.
 *
 * Lives outside AuthService so it can be tested directly — it is pure string
 * work with no need for a Nest container.
 */

/** Operating system, most specific marker first. */
function osOf(ua: string): string {
  if (/iPhone/.test(ua)) return "iPhone";
  if (/iPad/.test(ua)) return "iPad";
  if (/Android/.test(ua)) return "Android";
  if (/Windows/.test(ua)) return "Windows";
  if (/Mac OS X|Macintosh/.test(ua)) return "macOS";
  if (/CrOS/.test(ua)) return "ChromeOS";
  if (/Linux/.test(ua)) return "Linux";
  return "Device";
}

/** Browser, most specific marker first. */
function browserOf(ua: string): string {
  if (/Edg\//.test(ua)) return "Edge";
  if (/OPR\/|Opera/.test(ua)) return "Opera";
  if (/SamsungBrowser\//.test(ua)) return "Samsung Internet";
  if (/Chrome\//.test(ua)) return "Chrome";
  if (/Firefox\//.test(ua)) return "Firefox";
  if (/Safari\//.test(ua)) return "Safari";
  return "Browser";
}

export function deviceLabel(ua?: string | null): string {
  if (!ua?.trim()) return "Unknown device";
  return `${browserOf(ua)} on ${osOf(ua)}`;
}
