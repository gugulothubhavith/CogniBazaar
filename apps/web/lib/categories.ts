export type Category = {
  slug: string;
  name: string;
  emoji: string;
  /** Real category image (replaces the emoji on the storefront). */
  imageUrl?: string;
  gradient: string;
  subcategories: string[];
};

// Real category imagery (Unsplash — matches the API seed). The emoji stays as a
// graceful fallback if an image fails to load.
const IMG = (id: string) => `https://images.unsplash.com/photo-${id}?w=600&q=80&auto=format&fit=crop`;

export const CATEGORIES: Category[] = [
  {
    slug: "electronics",
    name: "Electronics",
    emoji: "📱",
    imageUrl: IMG("1498049794561-7780e7231661"),
    gradient: "bg-gradient-to-br from-violet-500/25 to-indigo-500/25",
    subcategories: ["Mobiles", "Laptops", "Headphones", "Cameras", "Wearables"],
  },
  {
    slug: "fashion",
    name: "Fashion",
    emoji: "👗",
    imageUrl: IMG("1445205170230-053b83016050"),
    gradient: "bg-gradient-to-br from-pink-500/25 to-rose-500/25",
    subcategories: ["Men", "Women", "Footwear", "Watches", "Bags"],
  },
  {
    slug: "home-kitchen",
    name: "Home & Kitchen",
    emoji: "🏠",
    imageUrl: IMG("1556911220-bff31c812dba"),
    gradient: "bg-gradient-to-br from-amber-500/25 to-orange-500/25",
    subcategories: ["Furniture", "Cookware", "Decor", "Storage", "Lighting"],
  },
  {
    slug: "grocery",
    name: "Grocery",
    emoji: "🛒",
    imageUrl: IMG("1542838132-92c53300491e"),
    gradient: "bg-gradient-to-br from-green-500/25 to-emerald-500/25",
    subcategories: ["Staples", "Snacks", "Beverages", "Household", "Personal care"],
  },
  {
    slug: "beauty",
    name: "Beauty",
    emoji: "💄",
    imageUrl: IMG("1596462502278-27bfdc403348"),
    gradient: "bg-gradient-to-br from-fuchsia-500/25 to-pink-500/25",
    subcategories: ["Makeup", "Skincare", "Fragrance", "Haircare", "Grooming"],
  },
  {
    slug: "sports",
    name: "Sports & Fitness",
    emoji: "🏋️",
    imageUrl: IMG("1517836357463-d25dfeac3438"),
    gradient: "bg-gradient-to-br from-cyan-500/25 to-sky-500/25",
    subcategories: ["Cardio", "Strength", "Cycling", "Outdoor", "Yoga"],
  },
  {
    slug: "toys-baby",
    name: "Toys & Baby",
    emoji: "🧸",
    imageUrl: IMG("1515488042361-ee00e0ddd4e4"),
    gradient: "bg-gradient-to-br from-yellow-500/25 to-amber-500/25",
    subcategories: ["Toys", "Diapers", "Feeding", "Strollers", "Learning"],
  },
  {
    slug: "books",
    name: "Books",
    emoji: "📚",
    imageUrl: IMG("1512820790803-83ca734da794"),
    gradient: "bg-gradient-to-br from-teal-500/25 to-cyan-500/25",
    subcategories: ["Fiction", "Academic", "Children", "Comics", "Regional"],
  },
  {
    slug: "automotive",
    name: "Automotive",
    emoji: "🚗",
    imageUrl: IMG("1492144534655-ae79c964c9d7"),
    gradient: "bg-gradient-to-br from-slate-500/25 to-zinc-500/25",
    subcategories: ["Car care", "Accessories", "Tools", "Bike gear", "Electronics"],
  },
  {
    slug: "health",
    name: "Health",
    emoji: "💊",
    imageUrl: IMG("1505751172876-fa1923c5c528"),
    gradient: "bg-gradient-to-br from-red-500/25 to-rose-500/25",
    subcategories: ["Wellness", "Devices", "Supplements", "Ayurveda", "First aid"],
  },
  {
    slug: "appliances",
    name: "Appliances",
    emoji: "🔌",
    imageUrl: IMG("1556909114-f6e7ad7d3136"),
    gradient: "bg-gradient-to-br from-blue-500/25 to-indigo-500/25",
    subcategories: ["TVs", "Refrigerators", "Washing", "Kitchen", "AC"],
  },
  {
    slug: "gaming",
    name: "Gaming",
    emoji: "🎮",
    imageUrl: IMG("1542751371-adc38448a05e"),
    gradient: "bg-gradient-to-br from-purple-500/25 to-violet-500/25",
    subcategories: ["Consoles", "Games", "Accessories", "PC", "VR"],
  },
];

/** Fallback tile gradient for a category slug, used behind the emoji when a
 *  product has no photograph. Callers that only carry a slug (collection
 *  cards, cart lines) would otherwise have no gradient to pass along. */
export function gradientFor(categorySlug: string | undefined): string {
  return (
    CATEGORIES.find((c) => c.slug === categorySlug)?.gradient ??
    "bg-gradient-to-br from-violet-500/25 to-indigo-500/25"
  );
}
