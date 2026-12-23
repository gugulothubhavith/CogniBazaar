"use client";

import { AssistantWidget } from "@/components/ai/assistant-widget";
import { ShopperModeBanner } from "@/components/seller/shopper-mode-banner";
import { ScrollProgress } from "@/components/site/scroll-progress";
import { SiteFooter } from "@/components/site/site-footer";
import { SiteHeader } from "@/components/site/site-header";
import type { CompanyProfile } from "@/lib/data/company";
import { isSellerPortalPath } from "@/lib/seller-routes";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

/**
 * Renders the customer storefront chrome (header, footer, scroll bar, shopping
 * AI widget) for shoppers — but NOT inside the seller **portal** (`/seller/dashboard`
 * etc.), which ships its own seller-grade top bar + navigation. The public seller
 * pages (`/seller` landing, pricing, …) keep the storefront chrome.
 */
export function SiteChrome({
  children,
  company,
}: {
  children: ReactNode;
  /** Company identity registry, resolved on the server in the root layout. */
  company: CompanyProfile;
}) {
  const pathname = usePathname();

  if (isSellerPortalPath(pathname)) {
    return <main className="min-h-screen">{children}</main>;
  }

  return (
    <>
      <ScrollProgress />
      <ShopperModeBanner />
      <SiteHeader />
      <main className="min-h-[60vh]">{children}</main>
      <SiteFooter company={company} />
      <AssistantWidget />
    </>
  );
}
