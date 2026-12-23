"use client";

import { useCallback, useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";

/**
 * Returns and replacements — storefront client.
 *
 * Every eligibility decision is made by the API (`returns-policy.ts`) and simply
 * rendered here. Re-deriving "is this still in the window" in the browser would
 * give two answers that drift apart, and the one the customer sees would be the
 * one that is wrong.
 */

export const RETURN_REASONS = [
  { value: "damaged", label: "Arrived damaged" },
  { value: "defective", label: "Faulty or not working" },
  { value: "wrong_item", label: "Wrong item sent" },
  { value: "not_as_described", label: "Not as described" },
  { value: "size_fit", label: "Size or fit" },
  { value: "missing_parts", label: "Parts missing" },
  { value: "changed_mind", label: "Changed my mind" },
] as const;

export type ReturnReason = (typeof RETURN_REASONS)[number]["value"];
export type ReturnType = "return" | "replacement";

export type Eligibility = { eligible: true; windowEndsAt: string } | { eligible: false; reason: string };

export type EligibleItem = {
  orderItemId: string;
  orderId: string;
  title: string;
  image: string | null;
  emoji: string;
  orderedAt: string;
  deliveredAt: string | null;
  orderStatus: string;
  existingRequest: { id: string; status: string; type: string } | null;
  returnEligibility: Eligibility;
  replacementEligibility: Eligibility;
};

export type ProductEligibility = {
  purchased: boolean;
  canComplain: boolean;
  items: EligibleItem[];
};

export type ReturnEvent = {
  id: string;
  actorRole: string;
  actorName: string;
  status: string;
  note: string | null;
  createdAt: string;
};

export type ReturnRequest = {
  id: string;
  orderId: string;
  orderItemId: string;
  type: ReturnType;
  reason: string;
  status: string;
  note: string | null;
  windowEndsAt: string | null;
  decidedAt: string | null;
  decisionNote: string | null;
  refundedAt: string | null;
  refundAmount: number | null;
  createdAt: string;
  product: { id: string; title: string; emoji: string; images: string } | null;
  events: ReturnEvent[];
};

export type ReturnsPolicy = {
  returnWindowDays: number;
  replacementWindowDays: number;
  nonReturnableCategories: string[];
  alwaysAcceptedReasons: string[];
};

export function getReturnsPolicy() {
  return apiFetch<ReturnsPolicy>("/api/returns/policy", { auth: false });
}

export function requestReturn(input: {
  orderItemId: string;
  type: ReturnType;
  reason: ReturnReason;
  note?: string;
}) {
  return apiFetch<ReturnRequest>("/api/returns", { method: "POST", body: input });
}

export function cancelReturn(id: string) {
  return apiFetch<ReturnRequest>(`/api/returns/${id}/status`, {
    method: "POST",
    body: { status: "cancelled" },
  });
}

/**
 * Whether the signed-in customer bought this product, and what they may do next.
 *
 * Also gates the "report a problem" entry on the product page: the API refuses a
 * product complaint from someone who never bought the item, so offering the
 * button to everyone would just be an error waiting to happen.
 */
export function useProductEligibility(productId: string, enabled: boolean) {
  const [data, setData] = useState<ProductEligibility | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!enabled || !productId) {
      setData(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    apiFetch<ProductEligibility>(`/api/returns/eligibility/${encodeURIComponent(productId)}`)
      .then((result) => {
        if (!cancelled) setData(result);
      })
      .catch(() => {
        // Not signed in, or the request failed. Treat as "no purchase" so the UI
        // simply omits the option rather than showing a broken control.
        if (!cancelled) setData({ purchased: false, canComplain: false, items: [] });
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [productId, enabled]);

  return { data, loading };
}

/** The customer's own return history, newest first. */
export function useMyReturns() {
  const [data, setData] = useState<ReturnRequest[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(() => {
    setLoading(true);
    apiFetch<ReturnRequest[]>("/api/returns/mine")
      .then((rows) => {
        setData(rows);
        setError(null);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Could not load your returns"))
      .finally(() => setLoading(false));
  }, []);

  useEffect(reload, [reload]);

  return { data, loading, error, reload };
}

/** Plain-language status, matching the labels the API uses. */
export function returnStatusLabel(status: string): string {
  switch (status) {
    case "requested":
      return "Requested";
    case "approved":
      return "Approved";
    case "rejected":
      return "Declined";
    case "in_transit":
      return "On its way back";
    case "received":
      return "Received";
    case "refunded":
      return "Refunded";
    case "replaced":
      return "Replaced";
    case "cancelled":
      return "Cancelled";
    default:
      return status;
  }
}

/** Progress order for the timeline. Terminal exits are handled separately. */
export const RETURN_TIMELINE = ["requested", "approved", "in_transit", "received"] as const;
