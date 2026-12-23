"use client";

import { SocialSignIn } from "@/components/auth/social-sign-in";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { ApiError } from "@/lib/api";
import {
  type RegisterInput,
  loginUser,
  registerUser,
  resendEmailOtp,
  verifyEmailOtp,
} from "@/lib/auth";
import { CATEGORIES } from "@/lib/categories";
import { cn } from "@/lib/utils";
import { Logo } from "@cognibazaar/brand";
import {
  Eye,
  EyeOff,
  Lock,
  Mail,
  MailCheck,
  ShieldCheck,
  Sparkles,
  Store,
  User,
} from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";

type Role = "customer" | "seller";
type Mode = "signin" | "register";

const DEMO = {
  customer: { email: "customer@cognibazaar.dev", password: "Demo@1234" },
  seller: { email: "seller@cognibazaar.dev", password: "Seller@1234" },
};

type Business = {
  businessName: string;
  phone: string;
  gstin: string;
  categorySlug: string;
  description: string;
  addressLine: string;
  city: string;
  state: string;
  pincode: string;
  pan: string;
  website: string;
};

const emptyBusiness: Business = {
  businessName: "",
  phone: "",
  gstin: "",
  categorySlug: CATEGORIES[0]?.slug ?? "electronics",
  description: "",
  addressLine: "",
  city: "",
  state: "",
  pincode: "",
  pan: "",
  website: "",
};

export function LoginForm({ initialMode }: { initialMode?: Mode } = {}) {
  const router = useRouter();
  const sp = useSearchParams();
  const [role, setRole] = useState<Role>(sp.get("role") === "seller" ? "seller" : "customer");
  // `initialMode` lets /register mount this form directly in sign-up mode; the
  // query parameter still wins so existing ?mode=register links keep working.
  const [mode, setMode] = useState<Mode>(
    sp.get("mode") === "register" ? "register" : (initialMode ?? "signin"),
  );
  /**
   * Where to land after signing in.
   *
   * `?next=` lets the cart, checkout and account area send people back to what
   * they were reaching for. Only same-site relative paths are honoured — an
   * absolute URL, or a protocol-relative `//evil.example`, would turn every
   * sign-in link into an open redirect.
   */
  const goHome = (userRole: string) => {
    if (userRole === "seller") return "/seller/dashboard";
    const next = sp.get("next");
    if (next?.startsWith("/") && !next.startsWith("//")) return next;
    return "/";
  };

  const [show, setShow] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [accepted, setAccepted] = useState(false);
  const [biz, setBiz] = useState<Business>(emptyBusiness);
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState(false);
  // Email verification step: set to the email awaiting its 6-digit OTP.
  const [otpEmail, setOtpEmail] = useState<string | null>(null);
  const [otpCode, setOtpCode] = useState("");
  const [resendIn, setResendIn] = useState(0);

  useEffect(() => {
    if (resendIn <= 0) return;
    const id = setInterval(() => setResendIn((s) => s - 1), 1000);
    return () => clearInterval(id);
  }, [resendIn]);

  const startOtpStep = (address: string) => {
    setOtpEmail(address);
    setOtpCode("");
    setResendIn(60);
  };

  const setBizField = (patch: Partial<Business>) => setBiz((b) => ({ ...b, ...patch }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      toast.error("Please enter email and password");
      return;
    }
    if (mode === "register" && !name.trim()) {
      toast.error("Please enter your name");
      return;
    }
    if (mode === "register" && !accepted) {
      toast.error("Please accept the Terms & Policies to create your account");
      return;
    }
    if (mode === "register" && role === "seller" && !biz.businessName.trim()) {
      toast.error("Please enter your business name");
      return;
    }

    setBusy(true);
    try {
      if (mode === "signin") {
        const user = await loginUser(email, password);
        toast.success("Welcome back to CogniBazaar!");
        router.push(goHome(user.role));
      } else {
        const payload: RegisterInput = { name: name.trim(), email, password, role };
        if (role === "seller") {
          Object.assign(payload, {
            businessName: biz.businessName.trim(),
            phone: biz.phone.trim() || undefined,
            gstin: biz.gstin.trim() || undefined,
            categorySlug: biz.categorySlug || undefined,
            description: biz.description.trim() || undefined,
            addressLine: biz.addressLine.trim() || undefined,
            city: biz.city.trim() || undefined,
            state: biz.state.trim() || undefined,
            pincode: biz.pincode.trim() || undefined,
            pan: biz.pan.trim() || undefined,
            website: biz.website.trim() || undefined,
          } satisfies Partial<RegisterInput>);
        }
        const result = await registerUser(payload);
        if (result.verificationRequired) {
          startOtpStep(result.email);
          toast.success("Account created — check your email for the verification code");
        } else if (role === "seller") {
          setPending(true);
          toast.success("Seller account created — pending approval");
        } else {
          toast.success("Account created 🎉");
          router.push(goHome(result.user.role));
        }
      }
    } catch (err) {
      if (err instanceof ApiError && err.message === "EMAIL_VERIFICATION_REQUIRED") {
        startOtpStep(email);
        toast("Verify your email to continue — we sent you a fresh code");
        return;
      }
      const msg =
        err instanceof ApiError
          ? err.message
          : "Something went wrong. Is the API running on :4000?";
      toast.error(msg);
    } finally {
      setBusy(false);
    }
  };

  const verifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!otpEmail) return;
    if (otpCode.trim().length !== 6) {
      toast.error("Enter the 6-digit code from your email");
      return;
    }
    setBusy(true);
    try {
      const user = await verifyEmailOtp(otpEmail, otpCode.trim());
      if (mode === "register" && role === "seller") {
        setOtpEmail(null);
        setPending(true);
        toast.success("Email verified — seller account pending approval");
      } else {
        toast.success("Email verified — welcome to CogniBazaar!");
        router.push(goHome(user.role));
      }
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Verification failed. Try again.");
    } finally {
      setBusy(false);
    }
  };

  const resendOtp = async () => {
    if (!otpEmail || resendIn > 0) return;
    try {
      await resendEmailOtp(otpEmail);
      setResendIn(60);
      toast.success("New code sent to your email");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Could not resend the code");
    }
  };

  const fillDemo = () => {
    setEmail(DEMO[role].email);
    setPassword(DEMO[role].password);
    toast("Demo credentials filled — hit continue");
  };

  // Email verification step → 6-digit OTP entry before the session is issued.
  if (otpEmail) {
    return (
      <div className="flex min-h-[calc(100vh-6.25rem)] items-center justify-center p-6">
        <div className="w-full max-w-md rounded-2xl border border-border bg-card/40 p-8 text-center">
          <span className="bg-aurora mx-auto grid size-14 place-items-center rounded-2xl text-white">
            <MailCheck className="size-7" />
          </span>
          <h1 className="mt-5 font-display text-2xl font-bold">Verify your email</h1>
          <p className="mt-2 text-muted-foreground">
            We sent a 6-digit code to{" "}
            <span className="font-medium text-foreground">{otpEmail}</span>. Enter it below to
            activate your account. The code expires in 10 minutes.
          </p>
          <form onSubmit={verifyOtp} className="mt-6 space-y-4">
            <input
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              placeholder="000000"
              value={otpCode}
              onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ""))}
              className="h-14 w-full rounded-xl border border-input bg-secondary/50 text-center font-display text-2xl font-bold tracking-[0.5em] outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/25"
              autoFocus
            />
            <Button
              type="submit"
              variant="aurora"
              size="lg"
              className="w-full"
              disabled={busy || otpCode.length !== 6}
            >
              {busy ? "Verifying…" : "Verify & continue"}
            </Button>
          </form>
          <div className="mt-4 flex items-center justify-between text-sm">
            <button
              type="button"
              onClick={() => setOtpEmail(null)}
              className="text-muted-foreground hover:text-foreground"
            >
              Use a different account
            </button>
            <button
              type="button"
              onClick={resendOtp}
              disabled={resendIn > 0}
              className={cn(
                "font-medium",
                resendIn > 0
                  ? "cursor-not-allowed text-muted-foreground"
                  : "text-primary hover:underline",
              )}
            >
              {resendIn > 0 ? `Resend code in ${resendIn}s` : "Resend code"}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Seller registration success → pending-approval state.
  if (pending) {
    return (
      <div className="flex min-h-[calc(100vh-6.25rem)] items-center justify-center p-6">
        <div className="w-full max-w-md rounded-2xl border border-border bg-card/40 p-8 text-center">
          <span className="bg-aurora mx-auto grid size-14 place-items-center rounded-2xl text-white">
            <Store className="size-7" />
          </span>
          <h1 className="mt-5 font-display text-2xl font-bold">
            Your seller account is pending approval
          </h1>
          <p className="mt-2 text-muted-foreground">
            Thanks for registering{" "}
            <span className="font-medium text-foreground">{biz.businessName}</span>. Our team
            reviews new sellers within 1–2 business days. You can prepare your products as drafts in
            the meantime.
          </p>
          <div className="mt-6 flex flex-col gap-2">
            <Button variant="aurora" onClick={() => router.push("/seller/dashboard")}>
              Go to seller dashboard
            </Button>
            <Button variant="ghost" onClick={() => router.push("/")}>
              Back to shopping
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="grid min-h-[calc(100vh-6.25rem)] lg:grid-cols-2">
      {/* Brand panel */}
      <div className="relative hidden overflow-hidden lg:block">
        <div className="bg-aurora absolute inset-0 bg-[length:200%_200%] animate-aurora" />
        <div className="absolute inset-0 bg-grid opacity-20" />
        <div className="relative flex h-full flex-col justify-between p-12 text-white">
          <span className="text-white">
            <Logo size={40} />
          </span>
          <div>
            <h2 className="font-display text-4xl font-extrabold leading-tight">
              The intelligent marketplace, built for everyone.
            </h2>
            <ul className="mt-8 space-y-4">
              {(
                [
                  { Icon: ShieldCheck, text: "Bank-grade security with 2FA & device management" },
                  { Icon: Sparkles, text: "AI price intelligence on every product" },
                  { Icon: Store, text: "B2B2C — shop or sell to millions" },
                ] as const
              ).map(({ Icon, text }) => (
                <li key={text} className="flex items-center gap-3">
                  <span className="grid size-10 place-items-center rounded-xl bg-white/15 backdrop-blur">
                    <Icon className="size-5" />
                  </span>
                  <span className="text-white/90">{text}</span>
                </li>
              ))}
            </ul>
          </div>
          <p className="text-sm text-white/70">© 2026 CogniBazaar · Demo platform</p>
        </div>
      </div>

      {/* Form panel */}
      <div className="flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-md">
          <div className="mb-6 lg:hidden">
            <Logo size={36} />
          </div>

          <h1 className="font-display text-3xl font-bold">
            {mode === "signin" ? "Welcome back" : "Create your account"}
          </h1>
          <p className="mt-1 text-muted-foreground">
            {mode === "signin"
              ? "Sign in to continue to CogniBazaar."
              : role === "seller"
                ? "Register your business to start selling on CogniBazaar."
                : "Join CogniBazaar in a few seconds."}
          </p>

          {/* Role toggle */}
          <div className="mt-6 grid grid-cols-2 gap-2 rounded-xl border border-border bg-card/40 p-1">
            {(["customer", "seller"] as Role[]).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRole(r)}
                className={cn(
                  "flex items-center justify-center gap-2 rounded-lg py-2.5 text-sm font-semibold transition",
                  role === r
                    ? "bg-primary text-primary-foreground shadow-glow"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {r === "customer" ? <User className="size-4" /> : <Store className="size-4" />}
                {r === "customer" ? "Customer" : "Seller"}
              </button>
            ))}
          </div>

          <form onSubmit={submit} className="mt-6 space-y-4">
            {mode === "register" && (
              <Field icon={<User className="size-4" />}>
                <input
                  type="text"
                  placeholder="Full name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="h-12 w-full bg-transparent pl-11 pr-4 text-sm outline-none"
                />
              </Field>
            )}
            <Field icon={<Mail className="size-4" />}>
              <input
                type="email"
                placeholder="Email address"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="h-12 w-full bg-transparent pl-11 pr-4 text-sm outline-none"
              />
            </Field>
            <Field icon={<Lock className="size-4" />}>
              <input
                type={show ? "text" : "password"}
                placeholder="Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="h-12 w-full bg-transparent pl-11 pr-11 text-sm outline-none"
              />
              <button
                type="button"
                onClick={() => setShow((s) => !s)}
                aria-label={show ? "Hide password" : "Show password"}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </button>
            </Field>

            {/* Seller business details (register + seller role) */}
            {mode === "register" && role === "seller" && (
              <div className="space-y-3 rounded-xl border border-border bg-card/40 p-4">
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-primary">
                  Business details
                </p>
                <Inp
                  value={biz.businessName}
                  onChange={(v) => setBizField({ businessName: v })}
                  placeholder="Business name *"
                />
                <div className="grid grid-cols-2 gap-3">
                  <Inp
                    value={biz.phone}
                    onChange={(v) => setBizField({ phone: v })}
                    placeholder="Phone"
                  />
                  <Inp
                    value={biz.gstin}
                    onChange={(v) => setBizField({ gstin: v })}
                    placeholder="GSTIN"
                  />
                </div>
                <Select
                  ariaLabel="Primary category"
                  value={biz.categorySlug}
                  onChange={(v) => setBizField({ categorySlug: v })}
                  options={CATEGORIES.map((c) => ({ value: c.slug, label: c.name }))}
                />
                <textarea
                  value={biz.description}
                  onChange={(e) => setBizField({ description: e.target.value })}
                  placeholder="What does your business sell?"
                  rows={2}
                  className="w-full rounded-xl border border-input bg-secondary/40 px-3.5 py-2.5 text-sm outline-none placeholder:text-muted-foreground/50 focus:border-primary focus:ring-2 focus:ring-primary/25"
                />
                <Inp
                  value={biz.addressLine}
                  onChange={(v) => setBizField({ addressLine: v })}
                  placeholder="Address line"
                />
                <div className="grid grid-cols-3 gap-3">
                  <Inp
                    value={biz.city}
                    onChange={(v) => setBizField({ city: v })}
                    placeholder="City"
                  />
                  <Inp
                    value={biz.state}
                    onChange={(v) => setBizField({ state: v })}
                    placeholder="State"
                  />
                  <Inp
                    value={biz.pincode}
                    onChange={(v) => setBizField({ pincode: v })}
                    placeholder="Pincode"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <Inp
                    value={biz.pan}
                    onChange={(v) => setBizField({ pan: v })}
                    placeholder="PAN"
                  />
                  <Inp
                    value={biz.website}
                    onChange={(v) => setBizField({ website: v })}
                    placeholder="Website"
                  />
                </div>
              </div>
            )}

            {mode === "signin" && (
              <div className="flex items-center justify-between text-sm">
                <label className="flex items-center gap-2 text-muted-foreground">
                  <input
                    type="checkbox"
                    className="size-4 accent-[hsl(var(--primary))]"
                    defaultChecked
                  />
                  Remember me
                </label>
                <Link
                  href={
                    email
                      ? `/forgot-password?email=${encodeURIComponent(email)}`
                      : "/forgot-password"
                  }
                  className="font-medium text-primary hover:underline"
                >
                  Forgot password?
                </Link>
              </div>
            )}

            {mode === "register" && (
              <label className="flex items-start gap-2.5 text-sm text-muted-foreground">
                <input
                  type="checkbox"
                  checked={accepted}
                  onChange={(e) => setAccepted(e.target.checked)}
                  className="mt-0.5 size-4 accent-[hsl(var(--primary))]"
                />
                <span>
                  I have read and accept the{" "}
                  <Link
                    href="/legal"
                    target="_blank"
                    className="font-medium text-primary hover:underline"
                  >
                    Terms, Policies & Licenses
                  </Link>{" "}
                  {role === "seller" ? "(including the Seller Agreement)" : ""}.
                </span>
              </label>
            )}

            <Button
              type="submit"
              variant="aurora"
              size="lg"
              className="w-full"
              disabled={busy || (mode === "register" && !accepted)}
            >
              {busy
                ? "Please wait…"
                : mode === "signin"
                  ? "Sign in"
                  : role === "seller"
                    ? "Register business"
                    : "Create account"}
            </Button>
          </form>

          {/* Social sign-in is offered to customers only. A seller account
              carries business details (GSTIN, payout bank, category) that a
              provider cannot supply, so those must go through registration. */}
          {role === "customer" ? <SocialSignIn className="mt-6" /> : null}

          <button
            type="button"
            onClick={fillDemo}
            className="mt-4 w-full rounded-lg border border-dashed border-border py-2.5 text-sm text-muted-foreground transition hover:border-primary/40 hover:text-foreground"
          >
            Use demo {role} credentials
          </button>

          <p className="mt-6 text-center text-sm text-muted-foreground">
            {mode === "signin" ? "New to CogniBazaar?" : "Already have an account?"}{" "}
            <button
              type="button"
              onClick={() => setMode(mode === "signin" ? "register" : "signin")}
              className="font-semibold text-primary hover:underline"
            >
              {mode === "signin" ? "Create an account" : "Sign in"}
            </button>
          </p>

          <p className="mt-6 text-center text-xs text-muted-foreground">
            By continuing you agree to our{" "}
            <Link href="/legal" className="underline hover:text-foreground">
              Terms & Privacy Policy
            </Link>
            .
          </p>
        </div>
      </div>
    </div>
  );
}

function Field({ icon, children }: { icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="relative rounded-xl border border-input bg-secondary/50 transition focus-within:border-primary focus-within:ring-2 focus-within:ring-ring/30">
      <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground">
        {icon}
      </span>
      {children}
    </div>
  );
}

function Inp({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
}) {
  return (
    <input
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className="h-11 w-full rounded-xl border border-input bg-secondary/40 px-3.5 text-sm outline-none transition-colors placeholder:text-muted-foreground/50 hover:border-border focus:border-primary focus:ring-2 focus:ring-primary/25"
    />
  );
}
