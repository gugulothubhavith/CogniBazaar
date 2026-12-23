"use client";

import { AccountNav, AccountQuickNav } from "@/components/account/account-nav";
import { AccountUserCard } from "@/components/account/account-user-card";
import { LogoutButton } from "@/components/account/logout-button";
import { SocialSignIn } from "@/components/auth/social-sign-in";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth";
import { Heart, Loader2, LogIn, MapPin, Package, ShieldCheck, UserPlus } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

/**
 * The account area's frame.
 *
 * Signed out, the sidebar was still rendered: an identity card reading
 * "Guest — Sign in to see your account", a nav of twelve links that every one
 * of which bounces you back to sign-in, and a Log out button for a session that
 * does not exist. It is replaced here by a single panel that says what signing
 * in gets you and offers the ways to do it.
 *
 * Gating at the frame also means each child page no longer needs its own
 * signed-out branch — they can assume a session.
 */
export function AccountShell({ children }: { children: ReactNode }) {
  const { isAuthed, ready } = useAuth();
  const pathname = usePathname();

  if (!ready) {
    return (
      <div className="container grid min-h-[50vh] place-items-center py-8">
        <Loader2 className="size-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!isAuthed) return <SignedOut returnTo={pathname} />;

  return (
    <div className="container py-6 lg:py-8">
      {/*
        DOM order is content-first, and that is load-bearing rather than
        cosmetic. Next's ScrollAndFocusHandler scrolls the page to the top on
        navigation and then, if the new segment's root node is still below the
        fold, calls scrollIntoView() on it. With the full nav stacked above the
        content on a phone that node sat ~970px down, so every account page —
        and every post-login redirect — landed mid-page. Keeping the content
        inside the first viewport makes that check pass and the jump disappear.

        Desktop is unchanged: explicit column/row placement puts the sidebar
        back on the left of the content it precedes here only on mobile.
      */}
      <div className="grid gap-6 lg:grid-cols-[280px_1fr] lg:items-start lg:gap-8">
        <div className="lg:sticky lg:top-28 lg:col-start-1 lg:row-start-1">
          <AccountUserCard />
          {/* On mobile the full nav moves below the content; here it would
              reintroduce the very offset described above. */}
          <div className="hidden lg:block">
            <AccountNav />
            <div className="mt-5 border-t border-border pt-4">
              <LogoutButton />
            </div>
          </div>
        </div>

        <AccountQuickNav className="lg:hidden" />

        <div className="min-w-0 lg:col-start-2 lg:row-start-1">{children}</div>

        <div className="lg:hidden">
          <p className="mb-3 border-t border-border pt-6 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            All account settings
          </p>
          <AccountNav />
          <div className="mt-5 border-t border-border pt-4">
            <LogoutButton />
          </div>
        </div>
      </div>
    </div>
  );
}

const BENEFITS = [
  { icon: Package, title: "Orders & tracking", text: "Follow every parcel and reorder in a tap." },
  { icon: Heart, title: "Wishlist", text: "Save things you love and get price-drop alerts." },
  { icon: MapPin, title: "Saved addresses", text: "Check out without retyping where you live." },
  {
    icon: ShieldCheck,
    title: "Security controls",
    text: "Two-factor, devices and privacy in one place.",
  },
];

function SignedOut({ returnTo }: { returnTo: string }) {
  // Come back to whatever they were reaching for, not a generic home page.
  const next = encodeURIComponent(returnTo || "/account");

  return (
    <div className="container max-w-3xl py-12">
      <div className="rounded-3xl border border-border bg-card/40 p-8 sm:p-10">
        <span className="grid size-12 place-items-center rounded-2xl bg-primary/15 text-primary">
          <LogIn className="size-6" />
        </span>
        <h1 className="mt-5 font-display text-3xl font-bold">Your account</h1>
        <p className="mt-2 max-w-lg text-muted-foreground">
          Sign in to see your orders, wishlist and saved addresses — or create an account in under a
          minute.
        </p>

        <div className="mt-6 flex flex-col gap-2 sm:flex-row">
          <Button asChild variant="aurora" size="lg" className="sm:w-auto">
            <Link href={`/login?next=${next}`}>
              <LogIn className="size-4" /> Sign in
            </Link>
          </Button>
          <Button asChild variant="secondary" size="lg" className="sm:w-auto">
            <Link href={`/register?next=${next}`}>
              <UserPlus className="size-4" /> Create an account
            </Link>
          </Button>
        </div>

        <SocialSignIn className="mt-8" />

        <div className="mt-8 grid gap-4 border-t border-border pt-8 sm:grid-cols-2">
          {BENEFITS.map(({ icon: Icon, title, text }) => (
            <div key={title} className="flex gap-3">
              <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-secondary text-muted-foreground">
                <Icon className="size-4" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-semibold">{title}</p>
                <p className="text-sm text-muted-foreground">{text}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      <p className="mt-4 text-center text-sm text-muted-foreground">
        Looking to sell instead?{" "}
        <Link href="/seller" className="font-medium text-primary hover:underline">
          Open a seller account
        </Link>
      </p>
    </div>
  );
}
