import { revalidateTag } from "next/cache";
import { NextResponse } from "next/server";

/**
 * Server-to-server cache purge, called by the API when admin-editable content
 * changes (currently the company identity registry).
 *
 * Server Components read company details through Next's data cache, so a socket
 * event alone cannot refresh them — `router.refresh()` would re-run the render
 * and hit the same cached fetch. This endpoint drops the tagged entry so the
 * next render fetches fresh data.
 *
 * Protected by a shared secret in `REVALIDATE_SECRET`. Without it the route
 * refuses every request: an open revalidation endpoint is a cheap way for
 * anyone to force cache stampedes against the API.
 */

/** Cache tags this route is willing to purge. */
const ALLOWED_TAGS = new Set(["company-profile"]);

export async function POST(request: Request): Promise<NextResponse> {
  const secret = process.env.REVALIDATE_SECRET;
  if (!secret) {
    return NextResponse.json(
      { revalidated: false, error: "Revalidation is not configured." },
      { status: 503 },
    );
  }

  const provided = request.headers.get("x-revalidate-secret") ?? "";
  if (!timingSafeEqual(provided, secret)) {
    return NextResponse.json({ revalidated: false, error: "Forbidden" }, { status: 403 });
  }

  let tag: string;
  try {
    const body = (await request.json()) as { tag?: unknown };
    tag = typeof body.tag === "string" ? body.tag : "";
  } catch {
    return NextResponse.json({ revalidated: false, error: "Invalid JSON body" }, { status: 400 });
  }

  // An allow-list, not free-form: an arbitrary tag would let a caller purge any
  // cached data in the app.
  if (!ALLOWED_TAGS.has(tag)) {
    return NextResponse.json({ revalidated: false, error: "Unknown tag" }, { status: 400 });
  }

  revalidateTag(tag);
  return NextResponse.json({ revalidated: true, tag, at: new Date().toISOString() });
}

/** Constant-time compare so the secret can't be recovered by timing the response. */
function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let mismatch = 0;
  for (let i = 0; i < a.length; i++) mismatch |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return mismatch === 0;
}
