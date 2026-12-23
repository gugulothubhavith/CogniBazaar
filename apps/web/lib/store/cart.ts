import { create } from "zustand";
import { persist } from "zustand/middleware";

export type CartItem = {
  /** Unique line key. For sized items this is `${productId}::${size}`. */
  id: string;
  /** Base product id used for links/lookups (defaults to `id` when no size). */
  productId?: string;
  size?: string;
  title: string;
  price: number;
  mrp?: number;
  /**
   * The product's real photo URL.
   *
   * Every caller used to put the product's *emoji* in this field and the cart,
   * checkout summary and order confirmation rendered it as text — so a basket
   * of real products showed a row of identical glyphs. It now carries the same
   * URL the product card shows, with `emoji`/`gradient` kept only as the
   * fallback tile for products that genuinely have no photograph.
   */
  image?: string;
  /** Fallback glyph, used only when `image` is missing or fails to load. */
  emoji?: string;
  /** Tailwind gradient paired with `emoji` on the fallback tile. */
  gradient?: string;
  sellerId?: string;
  qty: number;
};

/** A stored `image` is only usable as a photo if it is actually a URL. */
function isPhotoUrl(value: string | undefined): boolean {
  return !!value && (value.startsWith("http") || value.startsWith("/"));
}

type CartState = {
  items: CartItem[];
  /**
   * The coupon applied to this basket. It lives with the basket rather than in
   * the cart page's local state so it survives the walk to checkout — the code
   * is only ever a hint anyway; the server revalidates it before charging.
   */
  couponCode: string | null;
  add: (item: Omit<CartItem, "qty">, qty?: number) => void;
  remove: (id: string) => void;
  setQty: (id: string, qty: number) => void;
  setCoupon: (code: string | null) => void;
  clear: () => void;
};

export const useCart = create<CartState>()(
  persist(
    (set) => ({
      items: [],
      couponCode: null,
      add: (item, qty = 1) =>
        set((s) => {
          const existing = s.items.find((i) => i.id === item.id);
          if (existing) {
            return {
              items: s.items.map((i) => (i.id === item.id ? { ...i, qty: i.qty + qty } : i)),
            };
          }
          return { items: [...s.items, { ...item, qty }] };
        }),
      remove: (id) => set((s) => ({ items: s.items.filter((i) => i.id !== id) })),
      setQty: (id, qty) =>
        set((s) => ({
          items:
            qty <= 0
              ? s.items.filter((i) => i.id !== id)
              : s.items.map((i) => (i.id === id ? { ...i, qty } : i)),
        })),
      setCoupon: (code) => set({ couponCode: code }),
      // A cleared basket must drop its coupon too, or the next order silently
      // inherits a discount the shopper never re-applied.
      clear: () => set({ items: [], couponCode: null }),
    }),
    {
      name: "cognibazaar-cart",
      // v1 stored the product emoji in `image`. Handing that to next/image
      // would ask the optimiser to fetch "📱" as a URL, so baskets saved
      // before this change get the glyph moved to the field that renders it.
      version: 1,
      migrate: (persisted, from) => {
        const state = persisted as { items?: CartItem[] } | undefined;
        if (from >= 1 || !state?.items) return persisted as never;
        return {
          ...state,
          items: state.items.map((i) =>
            isPhotoUrl(i.image) ? i : { ...i, image: undefined, emoji: i.emoji ?? i.image },
          ),
        } as never;
      },
    },
  ),
);

export const selectCount = (s: CartState) => s.items.reduce((n, i) => n + i.qty, 0);
export const selectSubtotal = (s: CartState) => s.items.reduce((n, i) => n + i.price * i.qty, 0);
