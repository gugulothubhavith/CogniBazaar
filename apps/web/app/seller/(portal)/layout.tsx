import type { ReactNode } from "react";
import { SellerMobileNav } from "@/components/seller/seller-mobile-nav";
import { SellerNav } from "@/components/seller/seller-nav";
import { SellerStatusBanner } from "@/components/seller/seller-status-banner";
import { SellerTopbar } from "@/components/seller/seller-topbar";

export default function SellerPortalLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen">
      <SellerTopbar />
      {/* pb-20 clears the fixed phone tab bar so the last row of a table or the
          save button on Settings is never trapped underneath it. */}
      <div className="container py-6 pb-20 lg:py-8 lg:pb-8">
        <SellerStatusBanner />

        {/*
          The sidebar is desktop-only and the content comes first in the DOM.
          Stacking ten nav links above the page on a phone pushed the content
          below the fold, and Next's ScrollAndFocusHandler then scrolled that
          content into view on every navigation — so each seller page opened
          mid-scroll. Phones get the fixed tab bar below instead.
        */}
        <div className="grid gap-6 lg:grid-cols-[220px_1fr] lg:items-start lg:gap-8">
          <aside className="hidden lg:sticky lg:top-24 lg:col-start-1 lg:row-start-1 lg:block lg:self-start">
            <SellerNav />
          </aside>
          <div className="min-w-0 lg:col-start-2 lg:row-start-1">{children}</div>
        </div>
      </div>

      <SellerMobileNav />
    </div>
  );
}
