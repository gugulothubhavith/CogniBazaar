export const ORDER_STAGES = [
  { key: "placed", label: "Placed" },
  { key: "packed", label: "Packed" },
  { key: "shipped", label: "Shipped" },
  { key: "out_for_delivery", label: "Out for delivery" },
  { key: "delivered", label: "Delivered" },
] as const;

export type OrderStatus = (typeof ORDER_STAGES)[number]["key"];

export type OrderItem = { title: string; emoji: string; qty: number; price: number };

export type Order = {
  id: string;
  date: string;
  status: OrderStatus;
  items: OrderItem[];
  total: number;
  address: string;
  eta: string;
  trackingId: string;
  courier: string;
};

export const ORDERS: Order[] = [
  {
    id: "CB-2026-100482",
    date: "12 Jun 2026",
    status: "out_for_delivery",
    items: [
      { title: "Sony WH-CH720N Wireless ANC Headphones", emoji: "🎧", qty: 1, price: 9990 },
      { title: "Milton Thermosteel Flip Lid Flask 1000ml", emoji: "🍶", qty: 2, price: 1199 },
    ],
    total: 12388,
    address: "Home · Koramangala, Bengaluru 560034",
    eta: "Arriving today by 9 PM",
    trackingId: "CGBZ7741203IN",
    courier: "CogniShip Express",
  },
  {
    id: "CB-2026-099318",
    date: "5 Jun 2026",
    status: "shipped",
    items: [{ title: "Apple MacBook Air 13 (M3)", emoji: "💻", qty: 1, price: 104900 }],
    total: 104900,
    address: "Work · MG Road, Bengaluru 560001",
    eta: "Arriving 19 Jun",
    trackingId: "CGBZ7710882IN",
    courier: "BlueDart",
  },
  {
    id: "CB-2026-097744",
    date: "28 May 2026",
    status: "delivered",
    items: [
      { title: "Nike Air Force 1 '07 Sneakers", emoji: "👟", qty: 1, price: 6595 },
      { title: "Boldfit ProGrip Yoga Mat 6mm", emoji: "🧘", qty: 1, price: 999 },
    ],
    total: 7594,
    address: "Home · Koramangala, Bengaluru 560034",
    eta: "Delivered on 31 May",
    trackingId: "CGBZ7688410IN",
    courier: "CogniShip Express",
  },
  {
    id: "CB-2026-101205",
    date: "17 Jun 2026",
    status: "placed",
    items: [{ title: "Philips HD9252/90 Digital Air Fryer", emoji: "🍳", qty: 1, price: 9495 }],
    total: 9495,
    address: "Home · Koramangala, Bengaluru 560034",
    eta: "Arriving 21 Jun",
    trackingId: "CGBZ7760551IN",
    courier: "Delhivery",
  },
];

export type Address = {
  id: string;
  label: string;
  name: string;
  phone: string;
  line: string;
  city: string;
  pincode: string;
  isDefault: boolean;
};

export const ADDRESSES: Address[] = [
  {
    id: "a1",
    label: "Home",
    name: "Aarav Sharma",
    phone: "+91 98XXX 12345",
    line: "402, Cogni Residency, 5th Block, Koramangala",
    city: "Bengaluru, Karnataka",
    pincode: "560034",
    isDefault: true,
  },
  {
    id: "a2",
    label: "Work",
    name: "Aarav Sharma",
    phone: "+91 98XXX 12345",
    line: "CogniBazaar HQ, 12th Floor, MG Road",
    city: "Bengaluru, Karnataka",
    pincode: "560001",
    isDefault: false,
  },
];

export type SavedCard = {
  id: string;
  kind: "credit" | "debit" | "gift";
  brand: string;
  last4: string;
  expiry?: string;
  balance?: number;
};

export const CARDS: SavedCard[] = [
  { id: "c1", kind: "credit", brand: "VISA", last4: "4242", expiry: "08/28" },
  { id: "c2", kind: "debit", brand: "MasterCard", last4: "5398", expiry: "11/27" },
  { id: "g1", kind: "gift", brand: "CogniBazaar Gift Card", last4: "9921", balance: 2500 },
];

export type Device = {
  id: string;
  name: string;
  type: "windows" | "mac" | "android" | "ios" | "web";
  location: string;
  lastActive: string;
  current: boolean;
};

export const DEVICES: Device[] = [
  { id: "d1", name: "Windows 11 · Chrome", type: "windows", location: "Bengaluru, IN", lastActive: "Active now", current: true },
  { id: "d2", name: "iPhone 15 · CogniBazaar App", type: "ios", location: "Bengaluru, IN", lastActive: "2 hours ago", current: false },
  { id: "d3", name: "MacBook Air · Safari", type: "mac", location: "Mumbai, IN", lastActive: "Yesterday", current: false },
  { id: "d4", name: "Pixel 8 · CogniBazaar App", type: "android", location: "Bengaluru, IN", lastActive: "3 days ago", current: false },
];

export type Activity = { id: string; kind: "viewed" | "searched" | "ordered"; text: string; time: string };

export const ACTIVITY: Activity[] = [
  { id: "v1", kind: "viewed", text: "Viewed Apple MacBook Air 13 (M3)", time: "2 hours ago" },
  { id: "s1", kind: "searched", text: 'Searched "noise cancelling headphones"', time: "3 hours ago" },
  { id: "v2", kind: "viewed", text: "Viewed Apple Watch SE (2nd Gen)", time: "Yesterday" },
  { id: "o1", kind: "ordered", text: "Ordered Philips HD9252/90 Digital Air Fryer", time: "Yesterday" },
  { id: "s2", kind: "searched", text: 'Searched "running shoes men"', time: "2 days ago" },
];

export const USER = {
  name: "Aarav Sharma",
  email: "aarav.sharma@example.com",
  phone: "+91 98XXX 12345",
  gender: "Male",
  dob: "1996-04-12",
  emoji: "🧑🏻",
  joined: "March 2024",
  tier: "CogniBazaar Plus",
};
