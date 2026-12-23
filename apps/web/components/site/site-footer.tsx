import { type FooterColumn, FooterColumns } from "@/components/site/footer-columns";
import { Button } from "@/components/ui/button";
import { type CompanyProfile, entityLine } from "@/lib/data/company";
import { Logo } from "@cognibazaar/brand";
import { Github, Instagram, Linkedin, Send, Twitter } from "lucide-react";
import Link from "next/link";
import { CookiePreferencesLink } from "@/components/site/cookie-consent";

const COLUMNS: FooterColumn[] = [
  {
    title: "Shop",
    links: [
      ["All categories", "/categories"],
      ["Today's deals", "/deals"],
      ["New arrivals", "/new"],
      ["Brands", "/brands"],
    ],
  },
  {
    title: "Account",
    links: [
      ["My account", "/account"],
      ["Orders & tracking", "/account/orders"],
      ["Wishlist", "/account/wishlist"],
      ["Addresses", "/account/addresses"],
    ],
  },
  {
    title: "Sell",
    links: [
      ["Sell on CogniBazaar", "/seller"],
      ["Seller login", "/seller/login"],
      ["Seller dashboard", "/seller/dashboard"],
      ["Pricing & fees", "/seller/pricing"],
    ],
  },
  {
    title: "Help",
    links: [
      ["Browse FAQs", "/help/faqs"],
      ["Contact us", "/help/contact"],
      ["Returns & refunds", "/help/returns"],
      ["Privacy center", "/account/privacy"],
    ],
  },
  {
    title: "Policies",
    links: [
      ["Terms of Use", "/legal/terms"],
      ["Privacy Policy", "/legal/privacy"],
      ["Refunds & Cancellation", "/legal/refund-cancellation"],
      ["Shipping & Delivery", "/legal/shipping"],
      ["Seller Agreement", "/legal/seller-agreement"],
      ["Grievance Redressal", "/legal/grievance"],
      ["Cookie Policy", "/legal/cookies"],
      ["Open-source Licenses", "/legal/licenses"],
    ],
  },
];

const SOCIALS: { label: string; href: string; Icon: typeof Twitter }[] = [
  { label: "CogniBazaar on X", href: "https://x.com/cognibazaar", Icon: Twitter },
  { label: "CogniBazaar on Instagram", href: "https://instagram.com/cognibazaar", Icon: Instagram },
  {
    label: "CogniBazaar on LinkedIn",
    href: "https://linkedin.com/company/cognibazaar",
    Icon: Linkedin,
  },
  { label: "CogniBazaar on GitHub", href: "https://github.com/CogniBazaar", Icon: Github },
];

const PAYMENTS = ["VISA", "MasterCard", "UPI", "RuPay", "CogniPay"];

export function SiteFooter({ company }: { company: CompanyProfile }) {
  const { identity, contacts, officers } = company;
  const entity = entityLine(identity);
  // Each contact line is dropped entirely when the administrator has not set it,
  // so a partially-configured install shows a shorter footer rather than
  // "Customer care:  () · ".
  const care = [
    contacts.customerCarePhone &&
      `Customer care: ${contacts.customerCarePhone}${
        contacts.customerCareHours ? ` (${contacts.customerCareHours})` : ""
      }`,
    contacts.supportEmail,
  ].filter(Boolean) as string[];

  return (
    <footer className="relative mt-24 border-t border-border bg-background">
      <div className="container py-10 lg:py-14">
        {/* Mobile: brand block, then collapsed link groups. Desktop: six columns. */}
        <div className="grid gap-6 lg:grid-cols-[1.4fr_repeat(5,1fr)] lg:gap-10">
          <div className="space-y-4">
            <Logo size={34} />
            <p className="max-w-xs text-sm text-muted-foreground">
              The intelligent marketplace — transparent price history on every product and a
              delightful experience across every device.
            </p>
            <form className="flex max-w-sm items-center gap-2">
              <input
                type="email"
                placeholder="Email for deals & drops"
                className="h-11 w-full rounded-xl border border-input bg-secondary/60 px-4 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-ring/40"
              />
              <Button size="icon" aria-label="Subscribe" type="submit">
                <Send />
              </Button>
            </form>
            <div className="flex gap-2 pt-1">
              {SOCIALS.map(({ label, href, Icon }) => (
                <a
                  key={href}
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={label}
                  className="grid size-9 place-items-center rounded-lg border border-border hover:bg-secondary"
                >
                  <Icon className="size-4" />
                </a>
              ))}
            </div>
          </div>

          <FooterColumns columns={COLUMNS} />
        </div>
      </div>

      <div className="border-t border-border">
        <div className="container space-y-3 py-5 text-xs text-muted-foreground">
          {entity ? <p>{entity}</p> : null}
          <p>
            {care.length > 0 ? <>{care.join(" · ")} · </> : null}
            {officers.grievanceOfficer.name ? (
              <>Grievance Officer: {officers.grievanceOfficer.name} — </>
            ) : null}
            {/* py-1.5 -my-1.5 widens the touch target without moving anything:
                vertical padding on an inline box grows the hit area but does not
                change the line box, so these stay part of the sentence. */}
            <Link
              href="/legal/grievance"
              className="-my-1.5 py-1.5 underline hover:text-foreground"
            >
              Grievance Redressal
            </Link>
            {" · "}
            {/* Reopening the preference centre has to be possible after the
                banner is gone, or the choice is effectively one-time. */}
            <CookiePreferencesLink className="-my-1.5 py-1.5 underline hover:text-foreground" />
          </p>
        </div>
        <div className="container flex flex-col items-center justify-between gap-4 border-t border-border py-5 text-xs text-muted-foreground sm:flex-row">
          <p>
            © {new Date().getFullYear()} {identity.legalName || identity.brand}. All rights
            reserved.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            {PAYMENTS.map((p) => (
              <span
                key={p}
                className="rounded-md border border-border bg-secondary/50 px-2 py-1 font-medium"
              >
                {p}
              </span>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
}
