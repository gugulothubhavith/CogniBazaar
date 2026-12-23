/**
 * Share-link construction, as pure functions.
 *
 * Kept apart from the React component so the two things that actually go wrong —
 * what ends up in the URL, and how each platform wants its parameters — can be
 * tested without a DOM or a share sheet.
 */

/**
 * Query parameters stripped from a shared link.
 *
 * Two separate problems:
 *
 *  - **Preview parameters.** The admin's page preview appends `preview=1`,
 *    `theme` and a cache-busting `r`. Sharing from inside that iframe would send
 *    someone a link that renders in the operator's chosen theme with preview
 *    behaviour switched on.
 *  - **Inbound campaign parameters.** If a visitor arrived on a `utm_*` or
 *    `fbclid` link and shares the page, forwarding those attributes the campaign
 *    that brought *them* here, so every downstream visit is misattributed.
 *
 * Anything else is kept: `variant`, `size` and `colour` are the whole point of
 * sharing a specific configuration of a product.
 */
const STRIPPED_PARAMS = new Set([
  "preview",
  "theme",
  "r",
  "fbclid",
  "gclid",
  "msclkid",
  "igshid",
  "_gl",
  "ref",
  "ref_src",
]);

/** `utm_source`, `utm_medium`, … — matched by prefix rather than listed. */
const STRIPPED_PREFIXES = ["utm_"];

function isStripped(key: string): boolean {
  const lower = key.toLowerCase();
  return STRIPPED_PARAMS.has(lower) || STRIPPED_PREFIXES.some((p) => lower.startsWith(p));
}

/**
 * The link to actually share for a page.
 *
 * Also drops the fragment: `#reviews` is where the sharer happened to be
 * scrolled, not something they chose to send.
 */
export function canonicalShareUrl(href: string): string {
  let url: URL;
  try {
    url = new URL(href);
  } catch {
    // Not a URL we can reason about — hand it back untouched rather than
    // returning something broken.
    return href;
  }

  for (const key of [...url.searchParams.keys()]) {
    if (isStripped(key)) url.searchParams.delete(key);
  }
  url.hash = "";

  // `toString()` leaves a bare "?" behind once the last param is deleted.
  return url.toString().replace(/\?$/, "");
}

export type ShareTarget = {
  key: string;
  label: string;
  href: string;
};

/**
 * Per-platform share links.
 *
 * Every value is passed through `encodeURIComponent`. Skipping that is the usual
 * bug here: a product title containing `&` or `#` silently truncates the shared
 * text, and one containing a URL could redirect the share somewhere else.
 */
export function shareTargets(input: {
  url: string;
  title: string;
  price?: string;
}): ShareTarget[] {
  const url = encodeURIComponent(input.url);
  const priceSuffix = input.price ? ` — ${input.price}` : "";
  const message = encodeURIComponent(`${input.title}${priceSuffix}\n${input.url}`);
  const title = encodeURIComponent(input.title);
  const subject = encodeURIComponent(`Have a look at this: ${input.title}`);

  return [
    {
      key: "whatsapp",
      label: "WhatsApp",
      // wa.me takes the URL inside the text, not as a separate parameter.
      href: `https://wa.me/?text=${message}`,
    },
    {
      key: "x",
      label: "X",
      href: `https://twitter.com/intent/tweet?url=${url}&text=${title}`,
    },
    {
      key: "facebook",
      label: "Facebook",
      href: `https://www.facebook.com/sharer/sharer.php?u=${url}`,
    },
    {
      key: "telegram",
      label: "Telegram",
      href: `https://t.me/share/url?url=${url}&text=${title}`,
    },
    {
      key: "email",
      label: "Email",
      href: `mailto:?subject=${subject}&body=${message}`,
    },
  ];
}

/**
 * The text a native share sheet should carry.
 *
 * `url` is given separately from `text` on purpose — every platform that
 * implements the Web Share API renders the URL itself, and repeating it inside
 * the text produces a message with the link in it twice.
 */
export function nativeSharePayload(input: { url: string; title: string; price?: string }): {
  title: string;
  text: string;
  url: string;
} {
  return {
    title: input.title,
    text: input.price ? `${input.title} — ${input.price}` : input.title,
    url: input.url,
  };
}
