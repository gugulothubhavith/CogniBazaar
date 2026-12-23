import { LoginForm } from "@/components/auth/login-form";
import type { Metadata } from "next";
import { Suspense } from "react";

export const metadata: Metadata = {
  title: "Create your account",
  description: "Join CogniBazaar to shop, track orders and manage returns in one place.",
};

/**
 * Dedicated sign-up route.
 *
 * `LoginForm` already implements registration (including the seller variant and
 * the email-OTP step), it was just unreachable without knowing to append
 * `?mode=register`. This gives it a real URL to link to and share.
 */
export default function RegisterPage() {
  return (
    <Suspense fallback={<div className="min-h-[60vh]" />}>
      <LoginForm initialMode="register" />
    </Suspense>
  );
}
