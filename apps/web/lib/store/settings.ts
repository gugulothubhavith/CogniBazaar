import { create } from "zustand";
import { persist } from "zustand/middleware";

/**
 * Persistent user settings (localStorage). Every setter writes through to
 * localStorage immediately, so account pages auto-save on change and survive a
 * refresh — no "Save" button needed.
 */
export type SettingsState = {
  notifications: Record<string, boolean>;
  setNotification: (key: string, value: boolean) => void;
  language: string;
  currency: string;
  setPref: (patch: Partial<Pick<SettingsState, "language" | "currency">>) => void;
};

export const DEFAULT_NOTIFICATIONS: Record<string, boolean> = {
  orders: true,
  price: true,
  back: false,
  deals: true,
  recos: false,
  email: true,
  sms: true,
  push: true,
  whatsapp: false,
};

export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      notifications: DEFAULT_NOTIFICATIONS,
      setNotification: (key, value) =>
        set((s) => ({ notifications: { ...s.notifications, [key]: value } })),
      language: "en-IN",
      currency: "INR",
      setPref: (patch) => set(patch),
    }),
    { name: "cognibazaar-settings" },
  ),
);
