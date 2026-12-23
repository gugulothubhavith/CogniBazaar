"use client";

import { useSyncExternalStore } from "react";

/**
 * Client-side consent state and script gating.
 *
 * The old banner stored "accepted" or "rejected" in localStorage and nothing
 * read it — no script was ever actually withheld, which made the banner
 * decorative. This module is the gate: anything non-essential asks
 * `hasConsent()` before it runs, and re-asks when the choice changes.
 */

export const CONSENT_CATEGORIES = ["essential", "functional", "analytics", "marketing"] as const;
export type ConsentCategory = (typeof CONSENT_CATEGORIES)[number];
export type ConsentChoices = Record<ConsentCategory, boolean>;

export type ConsentState = {
  /** Null until the visitor has made a decision under the current policy. */
  choices: ConsentChoices | null;
  version: number | null;
  regime: "opt_in" | "opt_out" | null;
};

const STORAGE_KEY = "cb_consent_v2";
const ANON_KEY = "cb_anon_id";

const EMPTY: ConsentState = { choices: null, version: null, regime: null };

let state: ConsentState = EMPTY;
const listeners = new Set<() => void>();

function emit() {
  for (const l of listeners) l();
}

function read(): ConsentState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return EMPTY;
    const parsed = JSON.parse(raw) as ConsentState;
    return parsed?.choices ? parsed : EMPTY;
  } catch {
    return EMPTY;
  }
}

/** Stable per-browser id so a signed-out visitor's choice survives a reload. */
export function anonId(): string {
  if (typeof window === "undefined") return "";
  try {
    let id = localStorage.getItem(ANON_KEY);
    if (!id) {
      id = crypto.randomUUID();
      localStorage.setItem(ANON_KEY, id);
    }
    return id;
  } catch {
    // Storage blocked: a per-session id still beats no id, it just won't persist.
    return "";
  }
}

/** Hydrate from storage. Called once by the banner on mount. */
export function initConsent(): ConsentState {
  if (typeof window === "undefined") return EMPTY;
  state = read();
  emit();
  return state;
}

export function setConsent(next: { choices: ConsentChoices; version: number; regime: ConsentState["regime"] }) {
  state = { choices: next.choices, version: next.version, regime: next.regime };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Non-fatal: the choice still applies for this page view, and the server
    // holds the authoritative record.
  }
  emit();
}

/** Clear locally, so the banner reappears — used when the policy version moves on. */
export function clearConsent() {
  state = EMPTY;
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* ignore */
  }
  emit();
}

export function getConsent(): ConsentState {
  return state;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useConsent(): ConsentState {
  // Server snapshot is the empty state, so nothing non-essential is ever
  // rendered as consented during SSR.
  return useSyncExternalStore(subscribe, getConsent, () => EMPTY);
}

/**
 * May this category run right now?
 *
 * Answers false until a decision exists. Anything that depends on it therefore
 * stays off by default, which is the behaviour an opt-in regime requires and a
 * safe default everywhere else.
 */
export function hasConsent(category: ConsentCategory): boolean {
  if (category === "essential") return true;
  return state.choices?.[category] === true;
}

/**
 * Run `fn` once the visitor has consented to `category`, now or later.
 *
 * The pattern a third-party script should use: rather than checking once at
 * import time and silently never running, this fires when consent arrives.
 * Returns an unsubscribe function.
 */
export function whenConsented(category: ConsentCategory, fn: () => void): () => void {
  if (hasConsent(category)) {
    fn();
    return () => {};
  }
  let done = false;
  const stop = subscribe(() => {
    if (done || !hasConsent(category)) return;
    done = true;
    fn();
    stop();
  });
  return stop;
}

export const ALL_ON: ConsentChoices = {
  essential: true,
  functional: true,
  analytics: true,
  marketing: true,
};

export const ESSENTIAL_ONLY: ConsentChoices = {
  essential: true,
  functional: false,
  analytics: false,
  marketing: false,
};
