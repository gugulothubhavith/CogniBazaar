"use client";

import { useEffect, useState } from "react";
import {
  type SessionUser,
  apiFetch,
  clearSession,
  getStoredUser,
  getToken,
  setSession,
} from "@/lib/api";

export type { SessionUser };

type AuthState = {
  user: SessionUser | null;
  token: string | null;
  ready: boolean;
};

type AuthPayload = { user: SessionUser; accessToken: string; refreshToken?: string };

/**
 * Reactive session hook backed by localStorage (`cb_token` / `cb_user`). Stays in
 * sync across tabs and components via the `cb-auth-changed` event + `storage`.
 */
export function useAuth() {
  const [state, setState] = useState<AuthState>({ user: null, token: null, ready: false });

  useEffect(() => {
    const read = () => setState({ user: getStoredUser(), token: getToken(), ready: true });
    read();
    window.addEventListener("cb-auth-changed", read);
    window.addEventListener("storage", read);
    return () => {
      window.removeEventListener("cb-auth-changed", read);
      window.removeEventListener("storage", read);
    };
  }, []);

  return {
    ...state,
    isAuthed: !!state.token,
    logout: () => clearSession(),
  };
}

export type RegisterInput = {
  name: string;
  email: string;
  password: string;
  role?: "customer" | "seller";
  // seller-only optional fields
  businessName?: string;
  phone?: string;
  gstin?: string;
  categorySlug?: string;
  description?: string;
  region?: string;
  addressLine?: string;
  city?: string;
  state?: string;
  pincode?: string;
  pan?: string;
  website?: string;
};

type VerificationRequired = { verificationRequired: true; email: string };

export type RegisterResult =
  | { verificationRequired: true; email: string }
  | { verificationRequired: false; user: SessionUser };

/**
 * Registers an account. New accounts must verify their email with a 6-digit
 * OTP before a session is issued — the API returns `{ verificationRequired }`
 * instead of tokens in that case.
 */
export async function registerUser(input: RegisterInput): Promise<RegisterResult> {
  const data = await apiFetch<AuthPayload | VerificationRequired>("/api/auth/register", {
    method: "POST",
    auth: false,
    body: input,
  });
  if ("verificationRequired" in data && data.verificationRequired) {
    return { verificationRequired: true, email: data.email };
  }
  const payload = data as AuthPayload;
  setSession(payload.user, payload.accessToken, payload.refreshToken);
  return { verificationRequired: false, user: payload.user };
}

export async function loginUser(email: string, password: string): Promise<SessionUser> {
  const data = await apiFetch<AuthPayload>("/api/auth/login", {
    method: "POST",
    auth: false,
    body: { email, password },
  });
  setSession(data.user, data.accessToken, data.refreshToken);
  return data.user;
}

/** Exchanges a valid email OTP for the session tokens. */
export async function verifyEmailOtp(email: string, code: string): Promise<SessionUser> {
  const data = await apiFetch<AuthPayload>("/api/auth/verify-email", {
    method: "POST",
    auth: false,
    body: { email, code },
  });
  setSession(data.user, data.accessToken, data.refreshToken);
  return data.user;
}

/** Requests a fresh OTP. Always resolves ok (no account enumeration). */
export async function resendEmailOtp(email: string): Promise<void> {
  await apiFetch<{ ok: boolean }>("/api/auth/resend-otp", {
    method: "POST",
    auth: false,
    body: { email },
  });
}
