"use client";

import { useSyncExternalStore } from "react";

/**
 * "Shop as customer" — a seller browsing the storefront with their own account.
 *
 * Persisted in localStorage and broadcast to every subscriber, including other
 * tabs, so the whole app agrees about which mode the seller is in.
 *
 * The value is read **synchronously**. An earlier version initialised to
 * `false` and loaded localStorage in an effect, which meant that on a hard load
 * of a storefront URL there was a render where a shopping seller looked like a
 * non-shopping one — and `RoleGate` used that frame to bounce them back to the
 * seller dashboard. `useSyncExternalStore` removes the window entirely: the
 * first client render already has the stored value.
 */

const KEY = "cb_shopping_mode";
const EVENT = "cb-shopping-mode";

export function getShoppingMode(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return localStorage.getItem(KEY) === "1";
  } catch {
    // Private mode or blocked storage — treat as not shopping.
    return false;
  }
}

export function setShoppingMode(on: boolean) {
  if (typeof window === "undefined") return;
  try {
    if (on) localStorage.setItem(KEY, "1");
    else localStorage.removeItem(KEY);
  } catch {
    // Nothing to persist to; the event below still updates this tab.
  }
  window.dispatchEvent(new Event(EVENT));
}

function subscribe(onChange: () => void): () => void {
  window.addEventListener(EVENT, onChange);
  // "storage" fires in the *other* tabs, keeping a multi-tab seller consistent.
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

// The server has no localStorage, so it always renders the non-shopping view;
// React reconciles to the real value immediately after hydration.
const serverSnapshot = () => false;

/** Reactive: true when the signed-in seller is browsing as a customer. */
export function useShoppingMode(): boolean {
  return useSyncExternalStore(subscribe, getShoppingMode, serverSnapshot);
}
