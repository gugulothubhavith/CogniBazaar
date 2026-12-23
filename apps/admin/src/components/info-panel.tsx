import { cn } from "@/lib/cn";
import { ChevronDown, HelpCircle } from "lucide-react";
import { useEffect, useState } from "react";

/**
 * Explains what an admin surface is for.
 *
 * The control plane has ~30 pages and several of them ("Control Center",
 * "AI Operating System", "SOC") are not self-describing — an operator opening
 * one for the first time cannot tell what it changes or who it affects. Each
 * page declares its own entry in `PAGE_INFO` below.
 *
 * Collapsed by default after the first read: the panel is genuinely useful once
 * and noise every time after, so the open/closed choice is remembered per page.
 */

export type PageInfo = {
  /** One line: what this page *is*. */
  what: string;
  /** Who opens it day to day. */
  who: string;
  /** What actually changes when you edit here. */
  changes: string;
  /** Where the effect is visible — usually a storefront surface. */
  visibleAt?: string;
  /** Anything that will bite someone who edits without knowing it. */
  caution?: string;
};

const STORAGE_PREFIX = "cb_admin_info_open:";

export function InfoPanel({ pageKey, info }: { pageKey: string; info: PageInfo }) {
  // Open on first visit, then respect whatever the operator last chose.
  const [open, setOpen] = useState(() => {
    try {
      return localStorage.getItem(STORAGE_PREFIX + pageKey) !== "0";
    } catch {
      // Private mode or blocked storage — default to showing it.
      return true;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_PREFIX + pageKey, open ? "1" : "0");
    } catch {
      // Preference is a nicety; failing to persist it must not break the page.
    }
  }, [pageKey, open]);

  return (
    <div className="mb-5 overflow-hidden rounded-2xl border border-primary/25 bg-primary/[0.04]">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex w-full items-center gap-2 px-4 py-2.5 text-left"
      >
        <HelpCircle className="size-4 shrink-0 text-primary" />
        <span className="flex-1 text-sm font-semibold">What is this page?</span>
        <ChevronDown className={cn("size-4 transition-transform", open && "rotate-180")} />
      </button>

      {open && (
        <div className="space-y-2 border-t border-primary/20 px-4 py-3 text-sm">
          <p>{info.what}</p>
          <dl className="grid gap-x-6 gap-y-1.5 sm:grid-cols-[7rem_1fr]">
            <dt className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Used by
            </dt>
            <dd className="text-muted-foreground">{info.who}</dd>

            <dt className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Editing this
            </dt>
            <dd className="text-muted-foreground">{info.changes}</dd>

            {info.visibleAt && (
              <>
                <dt className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Shows up at
                </dt>
                <dd className="text-muted-foreground">{info.visibleAt}</dd>
              </>
            )}
          </dl>
          {info.caution && (
            <p className="rounded-lg bg-warning/10 px-3 py-2 text-xs text-warning">
              {info.caution}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * One entry per admin route.
 *
 * Written for somebody who has never seen the page — plain language, no
 * internal jargon, and honest about blast radius.
 */
export const PAGE_INFO: Record<string, PageInfo> = {
  "/": {
    what: "The daily snapshot: today's orders, revenue and anything needing attention.",
    who: "Everyone, as a starting point each morning.",
    changes: "Nothing — this page only reads.",
  },
  "/executive": {
    what: "Live business vitals with a rolling activity feed of what just happened across the marketplace.",
    who: "Founders and anyone on call.",
    changes: "Nothing, except 'Clear my view', which hides older feed entries for you alone.",
    caution: "Clearing the feed never deletes orders or records — it only changes what you see.",
  },
  "/analytics": {
    what: "Deep reporting: revenue trend, checkout funnel, repeat-purchase cohorts, payment reliability and stock health.",
    who: "Anyone deciding where to spend effort or money.",
    changes: "Nothing — read-only, with CSV export.",
    caution: "Figures are computed live from orders, so they move as orders arrive.",
  },
  "/soc": {
    what: "Security operations: failed logins, blocked addresses, threat events and open incidents.",
    who: "Whoever is responsible for security.",
    changes: "Blocking an address takes effect immediately for real visitors.",
  },
  "/control-center": {
    what: "A cross-cutting index of everything scheduled or currently live — banners, coupons and campaigns in one list.",
    who: "Whoever is running a promotion and needs to see what's already on.",
    changes: "Nothing here; it links out to the page that owns each item.",
  },
  "/campaigns": {
    what: "Marketing campaigns with A/B variants, budgets, targeting and performance.",
    who: "Marketing.",
    changes: "An active campaign renders to shoppers as soon as it's approved and in its date window.",
    visibleAt: "Storefront home and category pages.",
  },
  "/sales": {
    what: "Time-boxed sale events that apply a discount across a set of products.",
    who: "Marketing and category managers.",
    changes: "Prices shoppers see change while the sale is live.",
    visibleAt: "Product pages, category pages and the cart.",
    caution: "Overlapping sales and coupons stack — check the final price before going live.",
  },
  "/coupons": {
    what: "Discount codes shoppers type at checkout, with limits, expiry and minimum spend.",
    who: "Marketing.",
    changes: "An active code becomes redeemable immediately by anyone who knows it.",
    visibleAt: "Cart and checkout.",
  },
  "/discounts": {
    what: "Automatic price reductions that apply without a code.",
    who: "Marketing and category managers.",
    changes: "The displayed price drops for every matching product.",
    visibleAt: "Product cards, product pages and the cart.",
  },
  "/subscriptions": {
    what: "Seller subscription plans and their pricing — including the plan a seller must hold to publish products.",
    who: "Finance and operations.",
    changes: "Changing a plan's price or required flag affects what sellers can do.",
    caution: "Making a plan required blocks sellers who don't hold it from publishing.",
  },
  "/ads": {
    what: "Promotional tiles on the storefront, laid out on an 8-column grid.",
    who: "Marketing.",
    changes: "Active ads appear to shoppers within seconds — the storefront polls for them.",
    visibleAt: "Home page 'Featured' rail and the top of category pages.",
  },
  "/banners": {
    what: "Hero and strip banners: the large promotional artwork across the top of the storefront.",
    who: "Marketing.",
    changes: "Active banners appear to shoppers within seconds.",
    visibleAt: "Home page hero and promo strip.",
  },
  "/notifications": {
    what: "Message templates and the log of what was actually sent to customers.",
    who: "Support and marketing.",
    changes: "Editing a template changes the wording of every future send.",
    caution: "Templates are used by transactional messages such as order updates — keep them accurate.",
  },
  "/support": {
    what: "The customer complaint queue: what was raised, by whom, and how it was resolved.",
    who: "Support agents.",
    changes: "Replies and status changes are visible to the customer who raised the complaint.",
    visibleAt: "The customer's account area.",
  },
  "/returns": {
    what: "Requests to send an item back, for a refund or a replacement, with the full event trail for each.",
    who: "Support agents and logistics.",
    changes:
      "Every move is visible to the customer under Returns in their account, and to the seller in their portal.",
    visibleAt: "The customer's account area and the seller portal.",
    caution:
      "A request cannot skip stages — nothing can be marked refunded before it has been received back. The window each request was raised under is frozen at request time, so changing the policy today does not retroactively make an in-flight request out of time.",
  },
  "/bugs": {
    what: "Problems reported from the storefront, with the page, viewport, browser and recent console errors captured automatically.",
    who: "Engineering and support.",
    changes:
      "The resolution note you write is shown to the person who reported it, on their account page.",
    visibleAt: "The reporter's account area, under Bug Reports.",
  },
  "/moderation": {
    what: "Review queue for customer-written content — product reviews awaiting approval or reported as abusive.",
    who: "Support and catalogue managers.",
    changes: "Approving a review publishes it publicly under the product.",
    visibleAt: "Product pages.",
  },
  "/flags": {
    what: "Feature switches that turn parts of the product on or off without a deploy.",
    who: "Engineering and operations.",
    changes: "A flag takes effect for real users immediately.",
    caution: "These are live kill-switches — flipping one changes the product for everybody at once.",
  },
  "/releases": {
    what: "Version records for the desktop and mobile apps, including forced-update rules.",
    who: "Engineering.",
    changes: "Marking a release mandatory prompts users to update before continuing.",
  },
  "/products": {
    what: "The full catalogue — every product from every seller, with price, stock and imagery.",
    who: "Catalogue managers.",
    changes: "Edits are live on the storefront immediately.",
    visibleAt: "Product pages, search and category listings.",
  },
  "/categories": {
    what: "The category tree, its artwork, and the commission rate charged on each.",
    who: "Catalogue managers and finance.",
    changes: "Commission changes apply to orders placed from then on, not retrospectively.",
    visibleAt: "Storefront navigation and category pages.",
  },
  "/sellers": {
    what: "Seller accounts, their documents, and the approval queue for new applications.",
    who: "Operations.",
    changes: "Approving a seller lets them trade; suspending one takes their products off sale.",
    caution: "Suspension hides that seller's entire catalogue from shoppers.",
  },
  "/users": {
    what: "Customer accounts — contact details, order counts and account status.",
    who: "Support.",
    changes: "Suspending an account signs that person out and blocks them from ordering.",
  },
  "/staff": {
    what: "Employee accounts and the job-function roles that decide which admin pages each person can open.",
    who: "Whoever administers the team.",
    changes: "Role changes take effect on the person's next request — no sign-out needed.",
    caution:
      "Permissions here are enforced by the server. Provisioning an account issues a one-time password that cannot be recovered afterwards.",
  },
  "/company": {
    what: "The legal identity of the business: registered name, tax numbers, addresses, and the officers named in policies.",
    who: "Finance and legal.",
    changes: "These values are printed on invoices and published on the storefront's legal pages.",
    visibleAt: "Invoices, shipping labels, and the storefront footer and legal pages.",
    caution: "Tax identifiers appear on statutory documents — an error here is an error on real invoices.",
  },
  "/platform": {
    what: "Money settings: the platform fee, commission defaults, delivery charge and free-delivery threshold.",
    who: "Finance.",
    changes: "New orders are priced with the new values immediately.",
    visibleAt: "Cart and checkout totals.",
    caution: "This changes what shoppers actually pay. Confirm the figure before saving.",
  },
  "/orders": {
    what: "Every order, with fulfilment status and the ability to advance it.",
    who: "Logistics and support.",
    changes: "Advancing an order notifies the customer. Marking it delivered issues the tax invoice.",
    visibleAt: "The customer's order history.",
    caution: "Fulfilment moves forward only — an order cannot be returned to an earlier status.",
  },
  "/invoices": {
    what: "Issued tax invoices and the documents generated against each order.",
    who: "Finance.",
    changes: "Nothing — invoices are records and are not editable once issued.",
  },
  "/scheduler": {
    what: "Background jobs and their run history — the recurring work the platform does on its own.",
    who: "Engineering.",
    changes: "Triggering a job runs it now, against live data.",
  },
  "/ai-os": {
    what: "The AI subsystems: what each module does, whether it's enabled, and the insights it has produced.",
    who: "Engineering and operations.",
    changes: "Disabling a module stops that AI feature for real users.",
  },
  "/database": {
    what: "Browse any table with filters, sorting and CSV export, plus datastore health and backups.",
    who: "Engineering and support, for answering questions the other pages can't.",
    changes: "Browsing changes nothing. Direct row edits are separately permissioned and fully audited.",
    caution:
      "Passwords and two-factor secrets are never shown here, for any table. A direct row edit bypasses business rules — prefer the page that owns the record.",
  },
};
