import { RoleGate } from "@/components/auth/role-gate";
import { Providers } from "@/components/providers";
import { CompanyLiveSync } from "@/components/site/company-live-sync";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getMessages } from "next-intl/server";
import { ConnectivityGate } from "@/components/site/connectivity-gate";
import { CookieConsent } from "@/components/site/cookie-consent";
import { PreviewHighlight } from "@/components/site/preview-highlight";
import { SiteChrome } from "@/components/site/site-chrome";
import { getCompany } from "@/lib/data/company";
import { cn } from "@/lib/utils";
import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import { Inter, Sora } from "next/font/google";
import "./globals.css";

const sans = Inter({ subsets: ["latin"], variable: "--font-sans", display: "swap" });
const display = Sora({
  subsets: ["latin"],
  variable: "--font-display",
  display: "swap",
  weight: ["500", "600", "700", "800"],
});

export const metadata: Metadata = {
  title: {
    default: "CogniBazaar — The intelligent marketplace",
    template: "%s · CogniBazaar",
  },
  description:
    "Shop smarter on CogniBazaar — millions of products, real-time price history, and an experience tuned for delight across web, desktop and mobile.",
  metadataBase: new URL("https://cognibazaar.dev"),
  applicationName: "CogniBazaar",
  keywords: ["CogniBazaar", "ecommerce", "marketplace", "B2B2C", "shopping"],
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#0a0a14" },
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
  ],
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Fetched once per request on the server and handed to the chrome as a prop:
  // SiteChrome is a Client Component, so it cannot await this itself, and the
  // footer must stay server-rendered for the entity details to be crawlable.
  const company = await getCompany();
  // Resolved server-side from the cookie or Accept-Language (see i18n/request.ts)
  // so the first paint is already in the right language — no flash of English.
  const locale = await getLocale();
  const messages = await getMessages();

  return (
    <html lang={locale} suppressHydrationWarning className={cn(sans.variable, display.variable)}>
      <body className="grain min-h-screen bg-background font-sans antialiased">
        <NextIntlClientProvider locale={locale} messages={messages}>
        <Providers>
          <RoleGate />
          <CompanyLiveSync />
          <SiteChrome company={company}>{children}</SiteChrome>
          <CookieConsent />
          {/* Last, so its overlay sits above the chrome, the consent banner and
              the bug reporter — none of which can do anything useful with no
              connection anyway. */}
          <ConnectivityGate />
          {/* No-op unless the page was opened with ?preview=1 by the admin. */}
          <Suspense fallback={null}>
            <PreviewHighlight />
          </Suspense>
        </Providers>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
