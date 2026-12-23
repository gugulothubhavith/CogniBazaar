"use client";

import { apiFetch } from "@/lib/api";

export type ComplaintInput = {
  subject: string;
  message: string;
  category: string;
  priority: string;
  orderId?: string;
  target: "admin" | "seller";
  sellerId?: string;
  /** Set on a product page; the API verifies it and routes to that seller. */
  productId?: string;
  /**
   * What the complaint is about, as distinct from who answers it. Omitted, the
   * API infers it from whatever is attached.
   */
  scope?: "general" | "order" | "product" | "seller" | "platform";
};

export type Complaint = {
  id: string;
  subject: string;
  message: string;
  category: string;
  priority: string;
  status: string;
  target: string;
  sellerId?: string | null;
  sellerResponse?: string | null;
  createdAt: string;
};

export function submitComplaint(input: ComplaintInput) {
  return apiFetch<Complaint>("/api/support/complaints", { method: "POST", body: input });
}
