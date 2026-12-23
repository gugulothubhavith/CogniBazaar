import { API } from "@/lib/api-base";
import { create } from "zustand";
import { persist } from "zustand/middleware";

export type PriceAlert = {
  productId: string;
  title: string;
  target: number; // ₹ — notify at/below this
  channels: string[]; // in_app | email | sms | push | whatsapp
  createdAt: string;
};

type AlertsState = {
  alerts: Record<string, PriceAlert>;
  setAlert: (a: PriceAlert) => void;
  removeAlert: (productId: string) => void;
};

export const useAlerts = create<AlertsState>()(
  persist(
    (set) => ({
      alerts: {},
      setAlert: (a) => set((s) => ({ alerts: { ...s.alerts, [a.productId]: a } })),
      removeAlert: (productId) =>
        set((s) => {
          const { [productId]: _drop, ...rest } = s.alerts;
          return { alerts: rest };
        }),
    }),
    { name: "cognibazaar-alerts" },
  ),
);

/** Best-effort: record the alert on the API too (works when authenticated). */
export function syncAlertToApi(productId: string, target: number, channels: string[]) {
  const token = typeof window !== "undefined" ? localStorage.getItem("cb_token") : null;
  if (!token) return; // mock-auth storefront — local persistence is the source of truth
  fetch(`${API}/api/alerts`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({ productId, targetPrice: target, channels: channels.join(",") }),
  }).catch(() => {
    /* offline / unauthenticated — local store already has it */
  });
}
