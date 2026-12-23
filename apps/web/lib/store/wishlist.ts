import { create } from "zustand";
import { persist } from "zustand/middleware";

export type WishItem = {
  id: string;
  title: string;
  price: number;
  mrp?: number;
  /** Real product photo. `emoji`/`gradient` are the fallback tile only. */
  image?: string;
  emoji?: string;
  gradient?: string;
};

type WishState = {
  items: WishItem[];
  toggle: (item: WishItem) => void;
  remove: (id: string) => void;
  clear: () => void;
};

export const useWishlist = create<WishState>()(
  persist(
    (set) => ({
      items: [],
      toggle: (item) =>
        set((s) =>
          s.items.some((x) => x.id === item.id)
            ? { items: s.items.filter((x) => x.id !== item.id) }
            : { items: [...s.items, item] },
        ),
      remove: (id) => set((s) => ({ items: s.items.filter((x) => x.id !== id) })),
      clear: () => set({ items: [] }),
    }),
    { name: "cognibazaar-wishlist" },
  ),
);

export const selectWishCount = (s: WishState) => s.items.length;
