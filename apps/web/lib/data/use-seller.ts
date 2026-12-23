"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";

export type SellerStatus = "pending" | "approved" | "rejected" | "suspended";

export type PlanAccess = {
  businessSeller: boolean;
  aiCogni: boolean;
  businessExpiresAt: string | null;
  aiExpiresAt: string | null;
};

export type SellerSubscription = {
  id: string;
  planKey: string; // business_seller | ai_cogni
  tier: string; // monthly | half_yearly | yearly
  status: string;
  expiresAt: string;
  amountPaid: number;
};

export type SellerProfile = {
  id: string;
  status: SellerStatus;
  rejectReason?: string | null;
  suspendReason?: string | null;
  suspendedUntil?: string | null;
  chatEnabled?: boolean;
  name: string;
  logo?: string | null;
  banner?: string | null;
  description?: string | null;
  phone?: string | null;
  email?: string | null;
  region?: string | null;
  addressLine?: string | null;
  city?: string | null;
  state?: string | null;
  pincode?: string | null;
  gstin?: string | null;
  pan?: string | null;
  website?: string | null;
  bankName?: string | null;
  bankAccount?: string | null;
  ifsc?: string | null;
  categorySlug?: string | null;
  access?: PlanAccess; // subscription access summary
};

/** `/api/sellers/me` returns either a full profile or { status: "none" }. */
export type SellerMe = SellerProfile | { status: "none" };

export type SellerDashboard = {
  seller: SellerProfile;
  revenue: number;
  totalProducts: number;
  activeProducts: number;
  lowStock: number;
  avgPrice: number;
  inventoryValue: number;
  pendingOrders: number;
  totalOrders: number;
  /** `image` is the lead photo the API resolves; emoji is the fallback tile. */
  topProducts: {
    id: string;
    title: string;
    price: number;
    ratingCount: number;
    emoji: string;
    image: string | null;
  }[];
  insights: string[];
};

export type SellerOrderApproval = "pending" | "accepted" | "rejected";

export type SellerOrder = {
  id: string;
  status: string;
  approvalStatus: SellerOrderApproval;
  total: number;
  createdAt: string;
  items: {
    productId: string;
    title: string;
    emoji: string;
    image: string | null;
    price: number;
    qty: number;
  }[];
  user?: { name: string } | null;
};

export type SellerComplaint = {
  id: string;
  subject: string;
  message: string;
  category: string;
  priority: string;
  status: string;
  sellerResponse?: string | null;
  createdAt: string;
  buyerName?: string | null;
};

export function isSellerProfile(me: SellerMe | undefined): me is SellerProfile {
  return !!me && me.status !== "none";
}

export function useSellerMe(enabled = true) {
  return useQuery({
    queryKey: ["seller-me"],
    queryFn: () => apiFetch<SellerMe>("/api/sellers/me"),
    enabled,
    retry: false,
  });
}

export function useSellerDashboard(enabled = true) {
  return useQuery({
    queryKey: ["seller-dashboard"],
    queryFn: () => apiFetch<SellerDashboard>("/api/sellers/me/dashboard"),
    enabled,
    retry: false,
  });
}

export function useSellerOrders(status: string | undefined, enabled = true) {
  return useQuery({
    queryKey: ["seller-orders", status ?? "all"],
    queryFn: () =>
      apiFetch<SellerOrder[]>(
        `/api/sellers/me/orders${status ? `?status=${encodeURIComponent(status)}` : ""}`,
      ),
    enabled,
    retry: false,
  });
}

export function useSellerComplaints(enabled = true) {
  return useQuery({
    queryKey: ["seller-complaints"],
    queryFn: () => apiFetch<SellerComplaint[]>("/api/sellers/me/complaints"),
    enabled,
    retry: false,
  });
}

export function useUpdateSellerProfile() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (patch: Partial<SellerProfile>) =>
      apiFetch<SellerProfile>("/api/sellers/me", { method: "PATCH", body: patch }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["seller-me"] });
      void qc.invalidateQueries({ queryKey: ["seller-dashboard"] });
    },
  });
}

export function useAcceptOrder() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      apiFetch(`/api/sellers/me/orders/${id}/accept`, { method: "POST" }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["seller-orders"] });
      void qc.invalidateQueries({ queryKey: ["seller-dashboard"] });
    },
  });
}

export function useRejectOrder() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      apiFetch(`/api/sellers/me/orders/${id}/reject`, { method: "POST", body: { reason } }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["seller-orders"] });
      void qc.invalidateQueries({ queryKey: ["seller-dashboard"] });
    },
  });
}

/** Seller fulfilment: advance own accepted order (packed→shipped→out_for_delivery). */
export function useAdvanceSellerOrder() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: "shipped" | "out_for_delivery" }) =>
      apiFetch<SellerOrder>(`/api/sellers/me/orders/${id}/status`, {
        method: "POST",
        body: { status },
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["seller-orders"] });
      void qc.invalidateQueries({ queryKey: ["seller-dashboard"] });
    },
  });
}

// ── Printable documents (AWB label, shipping label, packing invoice) ──
export type SellerDocument = {
  id: string;
  number: string;
  type: string;
  title: string;
  status: string;
  issuedAt: string;
  orderId: string | null;
};

export function useSellerDocuments(enabled = true) {
  return useQuery({
    queryKey: ["seller-documents"],
    queryFn: () => apiFetch<SellerDocument[]>("/api/sellers/me/documents"),
    enabled,
    retry: false,
  });
}

export function useSellerOrderDocuments(orderId: string | null) {
  return useQuery({
    queryKey: ["seller-order-documents", orderId],
    queryFn: () => apiFetch<SellerDocument[]>(`/api/sellers/me/orders/${orderId}/documents`),
    enabled: !!orderId,
    retry: false,
  });
}

/** Re-issue the printable set for an accepted order whose generation failed. */
export function useRegenerateOrderDocuments() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      apiFetch<SellerDocument[]>(`/api/sellers/me/orders/${id}/documents/regenerate`, {
        method: "POST",
      }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["seller-documents"] }),
  });
}

export function useReplyComplaint() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, message }: { id: string; message: string }) =>
      apiFetch(`/api/sellers/me/complaints/${id}/reply`, { method: "POST", body: { message } }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["seller-complaints"] }),
  });
}

// ── Admin↔seller messaging ──
export type SellerMessage = {
  id: string;
  sender: "admin" | "seller" | string;
  kind: "message" | "notice" | string;
  body: string;
  createdAt: string;
};
export type SellerThread = { canReply: boolean; messages: SellerMessage[] };

export function useSellerMessages(enabled = true) {
  return useQuery({
    queryKey: ["seller-messages"],
    queryFn: () => apiFetch<SellerThread>("/api/sellers/me/messages"),
    enabled,
    retry: false,
    refetchInterval: 20000,
  });
}

export function useSendSellerMessage() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: string) =>
      apiFetch<SellerMessage>("/api/sellers/me/messages", { method: "POST", body: { body } }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["seller-messages"] }),
  });
}

// ── AI tools ──
export function aiDescribe(input: { title: string; brand?: string; category?: string }) {
  return apiFetch<{ description: string }>("/api/sellers/ai/describe", {
    method: "POST",
    body: input,
  });
}
export function aiSeo(title: string) {
  return apiFetch<{ seoTitle: string; keywords: string[]; metaDescription: string }>(
    "/api/sellers/ai/seo",
    { method: "POST", body: { title } },
  );
}
export function aiPrice(input: { price: number; mrp: number; category?: string }) {
  return apiFetch<{ recommendedPrice: number; reasoning: string }>("/api/sellers/ai/price", {
    method: "POST",
    body: input,
  });
}

// ── Seller subscription plans ──
export type SubscriptionPlan = {
  key: string; // business_seller | ai_cogni
  name: string;
  description?: string | null;
  priceMonthly: number;
  priceHalf: number;
  priceYearly: number;
  features: string[];
  enabled: boolean;
  required: boolean;
};

export type SubscriptionQuote = {
  planKey: string;
  planName: string;
  tier: string;
  months: number;
  basePrice: number;
  discount: number;
  payable: number;
  coupon: { code: string; valid: boolean; message: string | null } | null;
};

export type SubscriptionCheckout = {
  subscription: SellerSubscription;
  payment: { id: string; amount: number; status: string };
  access: PlanAccess;
};

export function useSubscriptionPlans() {
  return useQuery({
    queryKey: ["subscription-plans"],
    queryFn: () => apiFetch<SubscriptionPlan[]>("/api/subscriptions/plans"),
  });
}

export function useSubscriptionMine(enabled = true) {
  return useQuery({
    queryKey: ["subscription-mine"],
    queryFn: () =>
      apiFetch<{ access: PlanAccess; subscriptions: SellerSubscription[] }>("/api/subscriptions/me"),
    enabled,
  });
}

export function useSubscriptionQuote() {
  return useMutation({
    mutationFn: (body: { planKey: string; tier: string; couponCode?: string }) =>
      apiFetch<SubscriptionQuote>("/api/subscriptions/quote", { method: "POST", body }),
  });
}

export function useSubscriptionCheckout() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { planKey: string; tier: string; couponCode?: string }) =>
      apiFetch<SubscriptionCheckout>("/api/subscriptions/checkout", { method: "POST", body }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["seller-me"] });
      void qc.invalidateQueries({ queryKey: ["subscription-mine"] });
    },
  });
}

export type SubscriptionInit = {
  free?: boolean;
  keyId: string;
  razorpayOrderId: string;
  amount: number;
  amountPaise: number;
  currency: string;
  planKey: string;
  tier: string;
  subscription?: SellerSubscription;
  access?: PlanAccess;
};

/** Step 1 — create a Razorpay order for a plan (real cards/UPI/netbanking). */
export function subscriptionInit(body: { planKey: string; tier: string; couponCode?: string }) {
  return apiFetch<SubscriptionInit>("/api/subscriptions/checkout/init", { method: "POST", body });
}

/** Step 2 — verify the Razorpay callback and activate the plan. */
export function subscriptionVerify(body: {
  razorpayOrderId: string;
  razorpayPaymentId: string;
  razorpaySignature: string;
}) {
  return apiFetch<{ ok: boolean; access: PlanAccess }>("/api/subscriptions/checkout/verify", {
    method: "POST",
    body,
  });
}
