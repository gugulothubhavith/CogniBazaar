/**
 * The help centre's question catalogue.
 *
 * Structured rather than a flat list so the page can offer a category rail,
 * deep links and search. Answers are written to actually answer — where the
 * honest answer is "we cannot promise that", it says so rather than reaching
 * for a reassuring non-answer.
 *
 * Anything that depends on a configurable value (delivery threshold, return
 * window) is phrased so it stays true if an operator changes the setting, or
 * points at where the live number is shown.
 */

export type Faq = {
  /** Stable anchor — used in the URL, so it must not change once published. */
  id: string;
  q: string;
  a: string;
  /** Ids of related questions, rendered under the answer. */
  related?: string[];
};

export type FaqCategory = {
  slug: string;
  title: string;
  /** One line under the heading, so the rail is scannable. */
  blurb: string;
  items: Faq[];
};

export const FAQ_CATEGORIES: FaqCategory[] = [
  {
    slug: "ordering",
    title: "Ordering",
    blurb: "Placing an order, changing it, and tracking it.",
    items: [
      {
        id: "track-order",
        q: "How do I track my order?",
        a: "Account → My Orders. Each order shows a live timeline from placed through to delivered, along with the courier and the tracking number once the parcel is collected.",
        related: ["delivery-estimate", "change-address"],
      },
      {
        id: "change-address",
        q: "Can I change my delivery address after ordering?",
        a: "Until the order is packed, yes — contact support and we will update it. Once it is packed the parcel is physically labelled, so a change depends on whether the courier can reroute it. We will tell you honestly whether they can.",
        related: ["cancel-order"],
      },
      {
        id: "cancel-order",
        q: "Can I cancel an order?",
        a: "You can cancel any time before it is shipped, from Account → My Orders. After shipping, refuse the delivery or raise a return once it arrives — both end in a refund.",
        related: ["refund-timing", "return-window"],
      },
      {
        id: "order-not-confirmed",
        q: "I paid but the order isn't showing. What now?",
        a: "Give it a minute — the confirmation waits for the bank. If it still isn't there, check Account → My Orders before paying again, and contact support with the payment reference. We reconcile against the gateway, so a payment that succeeded will not be lost.",
        related: ["payment-failed"],
      },
      {
        id: "multiple-sellers",
        q: "Why did my order arrive in separate parcels?",
        a: "Items from different sellers ship separately from wherever each seller holds stock. Each parcel gets its own tracking, and you are charged delivery once, not per parcel.",
      },
    ],
  },
  {
    slug: "payments",
    title: "Payments",
    blurb: "How you can pay, and what happens when a payment fails.",
    items: [
      {
        id: "payment-methods",
        q: "Which payment methods can I use?",
        a: "Cards, UPI, net banking and wallets, all handled inside the payment provider's own secure window. Cash on delivery is not offered — we do not run our own delivery fleet, and collecting cash through a third-party courier is not something we can stand behind.",
        related: ["card-safety"],
      },
      {
        id: "card-safety",
        q: "Is it safe to save my card?",
        a: "We never see or store your full card number. Saving a card stores a network token that only works for payments to us, and every payment is 3-D Secure verified.",
      },
      {
        id: "payment-failed",
        q: "My payment failed but money left my account.",
        a: "That is an authorisation the bank has not settled. It reverses automatically, usually within 5–7 working days, without you doing anything. If it has not, send us the payment reference and we will chase it with the gateway.",
        related: ["refund-timing", "order-not-confirmed"],
      },
      {
        id: "delivery-charge",
        q: "What are the delivery charges?",
        a: "Delivery is free above a threshold and a flat fee below it. The exact charge for your basket is shown in the cart before you pay — that figure is calculated by the server, so it is the one you will actually be charged.",
      },
      {
        id: "coupon-not-working",
        q: "My coupon isn't applying.",
        a: "Most codes have a minimum spend, an expiry, or apply to specific categories. The cart says which condition was not met rather than silently ignoring the code.",
      },
    ],
  },
  {
    slug: "shipping",
    title: "Shipping & delivery",
    blurb: "Timelines, tracking, and what happens if delivery fails.",
    items: [
      {
        id: "delivery-estimate",
        q: "How long will delivery take?",
        a: "We use national courier partners rather than our own fleet, so the estimate comes from them. You will see their window before the order ships and a tracking link once it is collected. We do not promise a date the carrier has not given us.",
        related: ["track-order", "delivery-failed"],
      },
      {
        id: "delivery-failed",
        q: "Nobody was in when the courier came.",
        a: "Couriers normally reattempt the next working day and will leave a card or send an SMS. After the final attempt the parcel returns to the seller and we refund you automatically — you do not need to chase it.",
      },
      {
        id: "wrong-item",
        q: "I received the wrong item, or it arrived damaged.",
        a: "Raise it from Account → My Orders within the return window and include a photo. Damaged and wrong-item cases skip the usual return conditions.",
        related: ["return-window", "complaint-seller"],
      },
      {
        id: "international",
        q: "Do you deliver outside India?",
        a: "Not currently. Orders are priced and settled in Indian rupees and shipped domestically.",
      },
    ],
  },
  {
    slug: "returns",
    title: "Returns & refunds",
    blurb: "What can be returned, and when the money comes back.",
    items: [
      {
        id: "return-window",
        q: "What is the return window?",
        a: "Most products can be returned within the window shown on the product page. Some categories — perishables, personal-care items opened after delivery — cannot be returned for hygiene reasons, and the product page says so before you buy.",
        related: ["how-to-return", "refund-timing"],
      },
      {
        id: "how-to-return",
        q: "How do I return something?",
        a: "Account → My Orders → the order → Return. Choose a reason, and we arrange a pickup. Keep the original packaging where you can — it is not always required, but it makes the quality check faster.",
      },
      {
        id: "refund-timing",
        q: "When will I get my refund?",
        a: "The refund is issued once the returned item passes its quality check. From there banks typically take 5–7 working days to show it on your statement — that part is outside our control, and we would rather say so than quote a number we cannot hold to.",
        related: ["refund-method"],
      },
      {
        id: "refund-method",
        q: "Where does the refund go?",
        a: "Back to whatever you paid with. We cannot redirect a refund to a different card or account, because the reversal follows the original payment.",
      },
    ],
  },
  {
    slug: "warranty",
    title: "Warranty",
    blurb: "Manufacturer cover and how to claim it.",
    items: [
      {
        id: "warranty-cover",
        q: "Do products come with a warranty?",
        a: "Where the manufacturer offers one, it applies exactly as it would buying anywhere else. The product page states the period, and your invoice is the proof of purchase.",
        related: ["warranty-claim", "invoice-download"],
      },
      {
        id: "warranty-claim",
        q: "How do I claim under warranty?",
        a: "Warranty is between you and the manufacturer, through their service network — they hold the parts and the technicians. Download your invoice from Account → My Orders as proof of purchase. If you cannot get anywhere with them, raise a complaint and we will step in.",
      },
    ],
  },
  {
    slug: "account",
    title: "Account & security",
    blurb: "Signing in, two-factor, devices and deletion.",
    items: [
      {
        id: "enable-2fa",
        q: "How do I turn on two-factor authentication?",
        a: "Account → Security → Two-factor authentication. Any authenticator app works. We will also ask for a one-time code by email on a new sign-in even without it.",
      },
      {
        id: "sign-out-devices",
        q: "How do I sign out of other devices?",
        a: "Account → Devices shows every active session with where and when it started. You can end one, or all the others at once. Changing your password ends them all automatically.",
      },
      {
        id: "forgot-password",
        q: "I've forgotten my password.",
        a: "Use the reset link on the sign-in page. It arrives by email, expires after a short window, and works once. For your safety we give the same response whether or not the address has an account.",
      },
      {
        id: "delete-account",
        q: "Can I delete my account?",
        a: "Yes, from Account → Privacy. Deletion is scheduled rather than immediate: you get a 30-day window to change your mind, and the account is frozen in the meantime. Tax law requires us to keep invoice records, so those are retained in anonymised form.",
        related: ["data-export"],
      },
      {
        id: "no-otp",
        q: "My sign-in code hasn't arrived.",
        a: "Check spam first. Codes are sent regardless of your notification settings — a code is how you get back into your account, so it is never suppressed by an opt-out. If nothing arrives, contact support.",
      },
    ],
  },
  {
    slug: "privacy",
    title: "Privacy & data",
    blurb: "What we hold, and the control you have over it.",
    items: [
      {
        id: "data-export",
        q: "Can I get a copy of my data?",
        a: "Account → Privacy exports everything we hold about you in a machine-readable file — orders, addresses, reviews, preferences and your consent history.",
        related: ["delete-account", "cookie-choices"],
      },
      {
        id: "cookie-choices",
        q: "How do I change my cookie choices?",
        a: "Cookie preferences in the footer reopens the panel at any time. Rejecting is exactly as easy as accepting, and nothing beyond the essentials runs until you say it can.",
      },
      {
        id: "marketing-optout",
        q: "How do I stop marketing emails?",
        a: "Account → Notifications, or the unsubscribe link in any marketing email. Order updates and security alerts keep coming, because those are how you find out something happened to your account.",
      },
      {
        id: "data-sharing",
        q: "Do you sell my data?",
        a: "No. We share what a seller needs to fulfil your order, and what a courier needs to deliver it. Advertising partners only receive anything if you switch marketing cookies on, and that is off by default everywhere.",
      },
    ],
  },
  {
    slug: "selling",
    title: "Selling on CogniBazaar",
    blurb: "Onboarding, listing, fees and payouts.",
    items: [
      {
        id: "become-seller",
        q: "How do I start selling?",
        a: "Register from the Sell link, submit your business details and GSTIN, and wait for approval. We verify before you can list, which is slower for you and safer for buyers.",
        related: ["seller-fees", "seller-payouts"],
      },
      {
        id: "seller-fees",
        q: "What does it cost?",
        a: "A commission on each sale, which varies by category, plus a platform fee per order. Both are shown in the seller dashboard, and a change applies to new orders rather than retrospectively.",
      },
      {
        id: "seller-payouts",
        q: "When do I get paid?",
        a: "On a settlement cycle after delivery, once the return window has passed on the items in that cycle. The seller dashboard shows the gross, the commission deducted, and the net released.",
      },
      {
        id: "seller-suspended",
        q: "Why was my account suspended?",
        a: "Usually repeated cancellations, quality complaints, or a KYC document that has expired. The reason is shown in your dashboard, and you can respond to it — suspension is meant to be recoverable.",
      },
    ],
  },
  {
    slug: "complaints",
    title: "Complaints",
    blurb: "Raising an issue, and what happens if it isn't resolved.",
    items: [
      {
        id: "complaint-seller",
        q: "How do I complain about a seller?",
        a: "Raise it from the order. It goes to the seller with a response clock attached — how long they have depends on how urgent it is.",
        related: ["complaint-escalate"],
      },
      {
        id: "complaint-escalate",
        q: "The seller isn't responding. What now?",
        a: "Escalate it, and the platform takes ownership. The whole conversation carries over — you never have to explain it again from the beginning.",
      },
      {
        id: "complaint-reopen",
        q: "My complaint was closed but the problem came back.",
        a: "Reopen it. The history stays intact, so nobody starts from scratch, and a complaint that keeps reopening is visible to us as a pattern worth looking at.",
      },
      {
        id: "grievance-officer",
        q: "Who is the grievance officer?",
        a: "Named with their contact details on our Grievance Redressal page, as required. That is the formal route if the normal complaint process has not worked.",
      },
    ],
  },
  {
    slug: "rewards",
    title: "Rewards & gift cards",
    blurb: "Earning, spending and expiry.",
    items: [
      {
        id: "earn-rewards",
        q: "How do I earn rewards?",
        a: "Points accrue on delivered orders and on reviews that get published. Cancelled and returned orders do not earn — the points follow the sale actually completing.",
      },
      {
        id: "spend-rewards",
        q: "How do I spend points?",
        a: "They apply at checkout against the order total. Points cannot pay the delivery charge.",
      },
      {
        id: "gift-card-expiry",
        q: "Do gift cards expire?",
        a: "The expiry is printed on the card and shown in your account. We email a reminder before it lapses rather than letting it quietly run out.",
      },
    ],
  },
  {
    slug: "products",
    title: "Products & pricing",
    blurb: "Price history, availability and reviews.",
    items: [
      {
        id: "price-history",
        q: "What is the price history chart?",
        a: "Every product shows what it has actually cost over time, so you can tell a real discount from a raised-then-reduced one. We show it because it is occasionally unflattering to us.",
      },
      {
        id: "out-of-stock",
        q: "Can I be told when something is back in stock?",
        a: "Yes — use the notify button on the product page. It is off by default in your notification settings, so turning it on there enables the alerts.",
      },
      {
        id: "review-rules",
        q: "Can I review anything I like?",
        a: "You can review anything you have bought. Reviews are moderated for abuse and spam, not for being negative — a critical review that follows the rules stays up.",
      },
      {
        id: "invoice-download",
        q: "Where is my invoice?",
        a: "Account → My Orders, once the order is delivered. Invoices are issued on delivery rather than at checkout, so the document matches what you actually received.",
        related: ["warranty-claim"],
      },
    ],
  },
];

/** Flat list, for search and for resolving a `related` id. */
export const ALL_FAQS: (Faq & { category: string; categorySlug: string })[] = FAQ_CATEGORIES.flatMap(
  (c) => c.items.map((item) => ({ ...item, category: c.title, categorySlug: c.slug })),
);

export function findFaq(id: string) {
  return ALL_FAQS.find((f) => f.id === id);
}

/**
 * Substring search across question and answer.
 *
 * Deliberately simple: the corpus is small enough that a real index would be
 * more machinery than the problem needs, and a fuzzy matcher would surface
 * confident nonsense on a help page.
 */
export function searchFaqs(query: string) {
  const q = query.trim().toLowerCase();
  if (q.length < 2) return [];
  return ALL_FAQS.filter((f) => `${f.q} ${f.a}`.toLowerCase().includes(q));
}
