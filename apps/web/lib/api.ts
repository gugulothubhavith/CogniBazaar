// Storefront → CogniBazaar API. The base URL is defined once in lib/api-base.ts
// and re-exported here so existing `import { API } from "@/lib/api"` call sites
// keep working.
export { API } from "@/lib/api-base";
import { API } from "@/lib/api-base";
import { currentConnectivity, reportNetworkFailure } from "@/lib/connectivity";
import { isMutation, isNetworkFailure } from "@/lib/connectivity-policy";

const TOKEN_KEY = "cb_token";
const REFRESH_KEY = "cb_refresh";
const USER_KEY = "cb_user";

export type SessionUser = {
  id: string;
  name: string;
  email: string;
  role: "customer" | "seller" | "admin";
  /** Optional: only set once the account adds one in their profile. */
  phone?: string | null;
};

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(TOKEN_KEY);
}

/**
 * Do we believe a session exists?
 *
 * This used to read the refresh token out of localStorage. That token now lives
 * in an httpOnly cookie this code cannot see, so the check would always be
 * false and no 401 would ever be retried — every session would hard-expire
 * after 15 minutes. The presence of an access token (or a cached user) is the
 * readable proxy; the server still has the final say when /auth/refresh runs.
 */
function hasSession(): boolean {
  if (typeof window === "undefined") return false;
  return Boolean(localStorage.getItem(TOKEN_KEY) ?? localStorage.getItem(USER_KEY));
}

export function getStoredUser(): SessionUser | null {
  if (typeof window === "undefined") return null;
  const raw = localStorage.getItem(USER_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as SessionUser;
  } catch {
    return null;
  }
}

/**
 * `refreshToken` is accepted and deliberately ignored.
 *
 * The API still returns it in the login/register/verify body, but it is also
 * set as an httpOnly cookie — and that is the copy this app uses. Writing it to
 * localStorage as well would hand the long-lived credential straight back to
 * any injected script, which is the exact exposure the cookie removes. The
 * parameter stays in the signature so existing call sites keep compiling.
 */
export function setSession(user: SessionUser, accessToken: string, _refreshToken?: string) {
  if (typeof window === "undefined") return;
  localStorage.setItem(TOKEN_KEY, accessToken);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
  // Clear any refresh token left over from a session created before the cookie
  // migration, so upgrading users stop carrying one around.
  localStorage.removeItem(REFRESH_KEY);
  window.dispatchEvent(new Event("cb-auth-changed"));
}

export function clearSession() {
  if (typeof window === "undefined") return;
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(REFRESH_KEY);
  localStorage.removeItem(USER_KEY);
  window.dispatchEvent(new Event("cb-auth-changed"));
}

/** Refresh the cached user (e.g. after a profile update) without touching tokens. */
export function updateStoredUser(user: SessionUser) {
  if (typeof window === "undefined") return;
  localStorage.setItem(USER_KEY, JSON.stringify(user));
  window.dispatchEvent(new Event("cb-auth-changed"));
}

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
    this.name = "ApiError";
  }
}

type ApiInit = Omit<RequestInit, "body"> & { body?: unknown; auth?: boolean };

// A single in-flight refresh shared by all callers, so a burst of expired
// requests triggers exactly one /auth/refresh round-trip.
let refreshInFlight: Promise<string | null> | null = null;

async function refreshAccessToken(): Promise<string | null> {
  // No pre-flight token check any more: the refresh token now lives in an
  // httpOnly cookie that this code deliberately cannot read (see
  // apps/api/src/auth/refresh-cookie.ts). Whether a session exists is the
  // server's answer to give — a 401 here means "no valid cookie".
  if (!refreshInFlight) {
    refreshInFlight = (async () => {
      try {
        const res = await fetch(`${API}/api/auth/refresh`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          // Sends the httpOnly refresh cookie. Required because the storefront
          // and the API are different origins in development.
          credentials: "include",
          body: "{}",
        });
        if (!res.ok) {
          clearSession();
          return null;
        }
        const data = (await res.json()) as { accessToken: string };
        if (typeof window !== "undefined") {
          localStorage.setItem(TOKEN_KEY, data.accessToken);
          window.dispatchEvent(new Event("cb-auth-changed"));
        }
        return data.accessToken;
      } catch {
        return null;
      } finally {
        refreshInFlight = null;
      }
    })();
  }
  return refreshInFlight;
}

/**
 * Typed JSON fetch against the API. Attaches the Bearer token from localStorage
 * when `auth` is set (default true for non-GET, opt-in for GET). On a 401 for an
 * authed request it transparently refreshes the access token (15-min TTL) once
 * and retries, so long sessions don't fail with "Invalid or expired token".
 * Throws ApiError on non-2xx with the server's message when available.
 */
export async function apiFetch<T>(path: string, init: ApiInit = {}): Promise<T> {
  const { body, auth = true, headers, ...rest } = init;

  // Writes are refused up front while offline. A read that fails is just an
  // empty list; a write that fails is ambiguous — the caller cannot tell a
  // request that never left the device from one the server applied and whose
  // response was lost, and retrying the second kind places the order twice.
  if (isMutation(rest.method) && currentConnectivity() === "offline") {
    throw new ApiError(0, "You appear to be offline. This will work again once you reconnect.");
  }

  const doFetch = async (token: string | null) => {
    const h = new Headers(headers);
    if (body !== undefined && !(body instanceof FormData)) {
      h.set("Content-Type", "application/json");
    }
    if (auth && token) h.set("Authorization", `Bearer ${token}`);
    // Default 15s timeout so a hung API never leaves the UI spinning forever.
    const timeout = AbortSignal.timeout(15_000);
    const signal = rest.signal ? AbortSignal.any([rest.signal, timeout]) : timeout;
    return fetch(`${API}${path}`, {
      ...rest,
      signal,
      headers: h,
      body: body === undefined ? undefined : body instanceof FormData ? body : JSON.stringify(body),
    });
  };

  // Any request that dies at the network layer tells the connectivity gate
  // immediately, rather than leaving it to notice on its next heartbeat. Without
  // this, the first symptom of an outage is whatever the user just clicked
  // failing on its own with no explanation for up to 25 seconds.
  const send = async (token: string | null) => {
    try {
      return await doFetch(token);
    } catch (error) {
      if (isNetworkFailure(error)) {
        reportNetworkFailure();
        throw new ApiError(0, "Could not reach CogniBazaar. Check your connection and try again.");
      }
      throw error;
    }
  };

  let res = await send(auth ? getToken() : null);

  // Access token expired → refresh once and retry the same request.
  if (res.status === 401 && auth && hasSession()) {
    const fresh = await refreshAccessToken();
    if (fresh) res = await send(fresh);
  }

  const text = await res.text();
  const data = text ? safeJson(text) : null;
  if (!res.ok) {
    const msg =
      (data && typeof data === "object" && "message" in data
        ? String((data as { message: unknown }).message)
        : null) ?? `Request failed (${res.status})`;
    throw new ApiError(res.status, msg);
  }
  return data as T;
}

function safeJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

/** Upload a file via multipart/form-data → returns the absolute hosted URL. */
export async function uploadFile(
  file: File,
): Promise<{ url: string; filename: string; size: number; mime: string }> {
  const form = new FormData();
  form.append("file", file);
  return apiFetch("/api/uploads", { method: "POST", body: form });
}

// ── Enterprise documents (invoices, AWB labels, certificates…) ──

export type EnterpriseDoc = {
  id: string;
  number: string;
  type: string;
  title: string;
  status: string;
  issuedAt: string;
  verifyHash: string;
  orderId: string | null;
};

/** Human label for a DocumentRecord.type. */
export const DOC_TYPE_LABELS: Record<string, string> = {
  customer_invoice: "Customer Invoice",
  seller_invoice: "Seller Invoice",
  package_invoice: "Package Invoice",
  gst_invoice: "GST Invoice",
  credit_note: "Credit Note",
  debit_note: "Debit Note",
  shipping_label: "Shipping Label",
  awb_label: "AWB Label",
  return_label: "Return Label",
  refund_document: "Refund Document",
  warranty_certificate: "Warranty Certificate",
};

/** The signed-in customer's generated documents. */
export function listMyDocuments(): Promise<EnterpriseDoc[]> {
  return apiFetch<EnterpriseDoc[]>("/api/documents/mine", { auth: true });
}

/**
 * Download a document PDF (Bearer-authed binary) and open it in a new tab.
 * apiFetch returns parsed JSON, so we fetch the blob directly here.
 */
export async function openDocumentPdf(id: string): Promise<void> {
  // Open the tab synchronously (before any await) so popup blockers,
  // which only allow window.open inside a user gesture, don't kill it.
  const tab = typeof window !== "undefined" ? window.open("", "_blank") : null;

  const fetchPdf = (token: string | null) =>
    fetch(`${API}/api/documents/${id}/pdf`, {
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    });

  try {
    let res = await fetchPdf(getToken());
    // Access token expired (15-min TTL) → refresh once and retry, same as apiFetch.
    if (res.status === 401 && hasSession()) {
      const fresh = await refreshAccessToken();
      if (fresh) res = await fetchPdf(fresh);
    }
    if (!res.ok) throw new ApiError(res.status, `Could not load PDF (${res.status})`);
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    if (tab) tab.location.href = url;
    else window.open(url, "_blank", "noopener");
    // Give the new tab time to read the URL before revoking.
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  } catch (err) {
    tab?.close();
    throw err;
  }
}

/**
 * Print a document PDF via a hidden iframe (no document.write, no popup).
 * Used by the seller portal for one-click AWB / packing-slip printing.
 */
export async function printDocumentPdf(id: string): Promise<void> {
  const fetchPdf = (token: string | null) =>
    fetch(`${API}/api/documents/${id}/pdf`, {
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    });

  let res = await fetchPdf(getToken());
  if (res.status === 401 && hasSession()) {
    const fresh = await refreshAccessToken();
    if (fresh) res = await fetchPdf(fresh);
  }
  if (!res.ok) throw new ApiError(res.status, `Could not load PDF (${res.status})`);

  const blob = await res.blob();
  const url = URL.createObjectURL(blob);

  // Open the PDF in a new tab — the browser's native PDF viewer has a print
  // button, and some viewers (Chrome) support Ctrl+P / Cmd+P directly. This
  // avoids the cross-origin frame access error that iframe + contentWindow.print()
  // triggers on every browser.
  const tab = window.open(url, "_blank");
  if (!tab) {
    // Popup blocked — fall back to download so the user can open and print.
    const a = document.createElement("a");
    a.href = url;
    a.download = `document-${id}.pdf`;
    a.click();
  }
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export type VerificationResult = {
  valid: boolean;
  type?: string;
  number?: string;
  issuedAt?: string;
  status?: string;
  signatureValid?: boolean;
  order?: { id: string; status: string } | null;
  seller?: string | null;
  customer?: string | null;
  total?: number | null;
  verifiedAt?: string;
};

/** Public document verification (no auth) — powers the /verify/[hash] portal. */
export function verifyDocument(hash: string): Promise<VerificationResult> {
  return apiFetch<VerificationResult>(`/api/verify/${encodeURIComponent(hash)}`, { auth: false });
}
