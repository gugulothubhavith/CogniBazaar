import { type NextRequest, NextResponse } from "next/server";
import { CATEGORIES } from "@/lib/categories";

/**
 * Turn "this thing does not exist" into a real HTTP 404.
 *
 * `notFound()` inside a page component cannot always do this. Next resolves
 * `generateMetadata`, then begins streaming the document — and once the head has
 * been flushed the status line is already on the wire, so a later `notFound()`
 * can only swap the body. /product/<anything> and /category/<anything> therefore
 * answered **200** with the "This page could not be found" page inside them,
 * verified against a production standalone build. Search engines index a soft
 * 404 like that as a real page, and any caller checking `res.ok` reads a missing
 * product as a hit.
 *
 * Moving the check in front of rendering is what makes the status honest: this
 * runs before any of the response exists, so `NextResponse.rewrite` with an
 * explicit 404 is authoritative. /legal and /sale are not listed here — their
 * metadata is synchronous, so `notFound()` already produces a true 404 there and
 * a middleware hop would be pure overhead.
 */

const CATEGORY_SLUGS = new Set(CATEGORIES.map((c) => c.slug));

/** Where a rejected request is rendered — the app's own not-found UI. */
function notFound(req: NextRequest) {
  return NextResponse.rewrite(new URL("/_not-found", req.url), { status: 404 });
}

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  const category = /^\/category\/([^/]+)\/?$/.exec(pathname);
  if (category) {
    // Free: the category list is a local constant, so this costs no I/O.
    const slug = decodeURIComponent(category[1]);
    return CATEGORY_SLUGS.has(slug) ? NextResponse.next() : notFound(req);
  }

  const product = /^\/product\/([^/]+)\/?$/.exec(pathname);
  if (product) {
    const id = decodeURIComponent(product[1]);
    const base = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";
    try {
      // HEAD, not GET: only the status matters, and the page itself still does
      // the real fetch. Kept on a short timeout because a slow or down API must
      // not hold up a product page — see the catch.
      const res = await fetch(`${base}/api/catalog/products/${encodeURIComponent(id)}`, {
        method: "HEAD",
        signal: AbortSignal.timeout(2_000),
      });
      if (res.status === 404) return notFound(req);
    } catch {
      // API unreachable or slow. Fall through and let the page render: it has a
      // static seed fallback for exactly this case, and answering 404 because
      // our own backend blinked would be worse than a soft 404.
    }
    return NextResponse.next();
  }

  return NextResponse.next();
}

export const config = {
  // Scoped to the two route families that need it, so nothing else pays for
  // this — in particular no static asset, image or API request is matched.
  matcher: ["/category/:path*", "/product/:path*"],
};
