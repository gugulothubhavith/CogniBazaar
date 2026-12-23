import { CATEGORIES } from "@/lib/categories";
import { imagesFor } from "@/lib/data/images";

export type PricePoint = { t: string; price: number; iso: string };

export type Review = {
  id: string;
  author: string;
  rating: number;
  title: string;
  body: string;
  date: string;
  verified: boolean;
  helpful: number;
};

export type Variant = { name: string; options: string[] };

/** A selectable colourway: display name, swatch hex, and an optional image that
 *  the gallery switches to when the colour is picked. */
export type ProductColor = { name: string; hex: string; image?: string };

/** A single size with its own stock count (optional per-size inventory). */
export type SizeStock = { label: string; stock: number };

export type SpecGroup = { group: string; items: { label: string; value: string }[] };

export type ShowcaseBlock = { title: string; text: string; image?: string };

export type Product = {
  id: string;
  slug: string;
  title: string;
  brand: string;
  categorySlug: string;
  subcategory: string;
  emoji: string;
  gradient: string;
  images: string[];
  price: number;
  mrp: number;
  rating: number;
  ratingCount: number;
  inStock: boolean;
  stock: number;
  fastDelivery: boolean;
  assured: boolean;
  registeredAt: string;
  priceHistory: PricePoint[];
  description: string;
  highlights: string[];
  specifications: SpecGroup[];
  showcase: ShowcaseBlock[];
  variants: Variant[];
  /** Optional selectable colourways with swatches + optional per-colour image. */
  colors?: ProductColor[];
  /** Optional per-size stock. When present, `stock` is the sum across sizes. */
  sizes?: SizeStock[];
  sellerId: string;
  sellerName: string;
};

type Seed = [
  title: string,
  brand: string,
  sub: string,
  emoji: string,
  base: number,
  description?: string,
];

// ── Single demo seller — owns the entire catalog (every category). ──
export const STORE = {
  id: "seller-cognibazaar",
  name: "CogniBazaar Retail",
  owner: "Aarohi Verma",
  email: "seller@cognibazaar.dev",
  rating: 4.7,
  since: "2024",
  gstin: "29ABCDE1234F1Z5",
  category: "All categories",
};

const SEEDS: Record<string, Seed[]> = {
  electronics: [
    ["Samsung Galaxy S24 5G (256GB)", "Samsung", "Mobiles", "📱", 84999, "6.2-inch Dynamic AMOLED 2X 120Hz display, Exynos 2400 chip and a 50MP triple camera with Galaxy AI features like Circle to Search and Live Translate. 4000mAh battery with 25W fast charging."],
    ["Apple MacBook Air 13 (M3, 8GB/256GB)", "Apple", "Laptops", "💻", 114900, "Apple M3 chip with 8-core CPU and 10-core GPU in a fanless 1.24kg aluminium body. 13.6-inch Liquid Retina display, MagSafe charging and up to 18 hours of battery life."],
    ["Sony WH-CH720N Wireless ANC Headphones", "Sony", "Headphones", "🎧", 14990, "Lightweight over-ear headphones with Dual Noise Sensor active noise cancellation, up to 35 hours of battery and multipoint connection for two devices at once."],
    ["Canon EOS R50 Mirrorless Camera (RF-S 18-45mm Kit)", "Canon", "Cameras", "📷", 75995, "24.2MP APS-C mirrorless camera with Dual Pixel CMOS AF II subject tracking, 4K 30p oversampled video and a compact RF-S 18-45mm kit lens — a favourite with creators."],
    ["Apple Watch SE (2nd Gen, 40mm, GPS)", "Apple", "Wearables", "⌚", 29900, "S8 SiP-powered smartwatch with crash detection, heart-rate and sleep tracking, and 50m water resistance. Pairs with iPhone over watchOS."],
    ["OnePlus Pad (8GB/128GB)", "OnePlus", "Tablets", "📟", 37999, "11.61-inch 144Hz display in a unique 7:5 ratio, MediaTek Dimensity 9000 chip, quad speakers and a 9510mAh battery with 67W SUPERVOOC fast charging."],
  ],
  fashion: [
    ["Nike Air Force 1 '07 Sneakers", "Nike", "Footwear", "👟", 8195, "The 1982 basketball icon in full-grain leather with encapsulated Nike Air cushioning and a durable cupsole — an everyday streetwear staple."],
    ["Levi's Men's Trucker Denim Jacket", "Levi's", "Men", "🧥", 4999, "The original Type III trucker jacket in 100% cotton denim with signature button-flap chest pockets and a regular fit that layers over anything."],
    ["Vero Moda Women's Floral Maxi Dress", "Vero Moda", "Women", "👗", 3499, "Flowy floral-print maxi dress in lightweight woven fabric with a smocked bodice — easy styling from brunch to beach."],
    ["Titan Neo Chronograph Men's Watch", "Titan", "Watches", "⌚", 8995, "Chronograph from Titan's Neo collection with a stainless-steel case, mineral glass and water resistance, backed by Titan's 2-year warranty."],
    ["American Tourister Segno 32L Laptop Backpack", "American Tourister", "Bags", "🎒", 3999, "32-litre backpack with a padded 15.6-inch laptop compartment, front organiser and water-repellent fabric — built for daily commutes and cabin travel."],
    ["Fastrack UV-Protected Aviator Sunglasses", "Fastrack", "Eyewear", "🕶️", 2149, "Classic metal-frame aviators with 100% UV-protected lenses from Titan's youth eyewear brand, including a 1-year manufacturer warranty."],
  ],
  "home-kitchen": [
    ["Philips HD9252/90 Digital Air Fryer (4.1L)", "Philips", "Cookware", "🍳", 12995, "Rapid Air technology fries with up to 90% less fat. 4.1-litre pan, digital touch panel with 7 presets and dishwasher-safe parts."],
    ["Wakefit ShapeSense Orthopedic Memory Foam Mattress (Queen)", "Wakefit", "Furniture", "🛏️", 17999, "Queen-size orthopaedic mattress with memory foam that contours to the spine, a 100-night trial and 10-year warranty from the Indian sleep brand."],
    ["Wipro Garnet 9W Smart WiFi LED Bulb", "Wipro", "Lighting", "💡", 1799, "WiFi smart bulb with 16 million colours and tunable whites; works with Alexa and Google Assistant, no hub needed."],
    ["Milton Thermosteel Flip Lid Flask 1000ml", "Milton", "Storage", "🍶", 1545, "Double-wall vacuum-insulated 18/8 stainless-steel flask that keeps drinks hot or cold for 24 hours, with a leak-proof flip lid."],
    ["Larah by Borosil Opalware Dinner Set (19 Pieces)", "Borosil", "Decor", "🍽️", 2690, "19-piece opal glass dinner set that is bone-ash free, chip resistant and safe for microwave and dishwasher — light yet durable everyday crockery."],
    ["Raymond Home All-Season Double Bed Blanket", "Raymond Home", "Decor", "🧶", 2199, "Soft all-season double blanket in easy-care microfibre from Raymond's home linen range — warm without the weight."],
  ],
  grocery: [
    ["Figaro Extra Virgin Olive Oil 1L", "Figaro", "Staples", "🫒", 1299, "Cold-extracted Spanish extra virgin olive oil with natural antioxidants — suited to salads, dips and light sautéing."],
    ["Tata Salt Himalayan Rock Salt 1kg", "Tata", "Staples", "🧂", 255, "100% natural pink rock salt sourced from the Himalayan ranges, unrefined and free from additives."],
    ["Happilo Premium Dried Fruit & Nut Trail Mix 200g", "Happilo", "Snacks", "🥜", 449, "Ready-to-eat mix of almonds, cashews, raisins, cranberries and pumpkin seeds — no added sugar or preservatives."],
    ["Blue Tokai Attikan Estate Coffee 250g", "Blue Tokai", "Beverages", "☕", 549, "Single-estate 100% arabica from Attikan Estate, Karnataka, roasted to a medium profile with notes of chocolate and hazelnut."],
    ["Organic India Tulsi Green Tea (25 Tea Bags)", "Organic India", "Beverages", "🍵", 249, "Certified-organic green tea blended with three varieties of tulsi for everyday immunity and calm."],
    ["Vim Dishwash Liquid Gel Lemon 750ml", "Vim", "Household", "🧴", 225, "Lemon-powered dishwash gel from Hindustan Unilever that cuts through tough grease — one spoon cleans a sinkful of dishes."],
  ],
  beauty: [
    ["Lakmé 9to5 Primer + Matte Lipstick", "Lakmé", "Makeup", "💄", 600, "Built-in primer for one-swipe intense matte colour that lasts up to 12 hours, enriched with vitamin E."],
    ["Minimalist 10% Niacinamide Face Serum 30ml", "Minimalist", "Skincare", "🧴", 599, "Fragrance-free serum with 10% niacinamide and zinc to fade acne marks and regulate oil — from the Indian actives-first skincare brand."],
    ["Skinn by Titan Celeste EDP 100ml", "Skinn", "Fragrance", "🌸", 3295, "Long-lasting eau de parfum for women crafted by French perfumers for Titan's fragrance house — floral top notes over a warm woody base."],
    ["Mamaearth Onion Hair Oil 250ml", "Mamaearth", "Haircare", "💆", 599, "Onion-seed and redensyl hair oil for hair-fall control, free of mineral oil, silicones and parabens. Dermatologically tested."],
    ["Beardo Beard Grooming Kit", "Beardo", "Grooming", "🧔", 1250, "Complete kit with beard oil, beard wash, softening cream and comb from the Indian men's grooming brand."],
    ["Aqualogica Glow+ Dewy Sunscreen SPF 50 PA++++ (50g)", "Aqualogica", "Skincare", "☀️", 399, "Lightweight hybrid sunscreen with papaya extract and hyaluronic acid — no white cast, suited to all skin types."],
  ],
  sports: [
    ["Boldfit ProGrip Yoga Mat 6mm", "Boldfit", "Yoga", "🧘", 1299, "Anti-slip textured 6mm mat with carry strap, tear-resistant and lightweight — from the Indian fitness gear brand."],
    ["Kore PVC 20kg Home Gym Combo", "Kore", "Strength", "🏋️", 4999, "20kg PVC weight set with adjustable dumbbell rods, 3ft curl and 5ft straight rods plus accessories for full-body strength training at home."],
    ["Adidas Duramo SL Running Shoes", "Adidas", "Cardio", "👟", 5999, "Neutral running shoes with Lightmotion cushioning and a breathable mesh upper, built for daily runs and gym sessions."],
    ["Btwin 500 Road Cycling Helmet", "Btwin", "Cycling", "🚴", 1999, "In-mold road helmet with generous venting and a micro-adjust dial fit, CE certified, from Decathlon's cycling brand."],
    ["Wildcraft 45L Trekking Rucksack", "Wildcraft", "Outdoor", "🎒", 4499, "45-litre rucksack with padded shoulder straps, ventilated back panel and rain-cover pocket from India's leading outdoor brand."],
    ["Nivia Elastico Adjustable Skipping Rope", "Nivia", "Cardio", "🤸", 299, "Adjustable-length speed rope with ball-bearing handles for smooth rotation — cardio, HIIT and boxing workouts."],
  ],
  "toys-baby": [
    ["LEGO Classic Medium Creative Brick Box (484 Pieces)", "LEGO", "Toys", "🧱", 2999, "484 classic LEGO bricks in 35 colours with windows, wheels and an ideas booklet — open-ended building for ages 4 and up."],
    ["Pampers All-Round Protection Pants XL (56 Count)", "Pampers", "Diapers", "🍼", 1399, "Pant-style diapers with Magic Gel lock for up to 12 hours of dryness and an aloe-vera top sheet, for babies 12-17kg."],
    ["Miko Mini AI Robot for Kids", "Miko", "Learning", "🤖", 9999, "Palm-sized conversational AI robot from the Indian robotics startup, with adaptive learning content, stories and games for ages 5-10."],
    ["LuvLap Galaxy Baby Stroller", "LuvLap", "Strollers", "🛒", 8999, "Full-size stroller with 5-point harness, 3-position recline, reversible handlebar and a large canopy; suitable from 0-3 years."],
    ["Dimpy Stuff Soft Teddy Bear (40cm)", "Dimpy Stuff", "Toys", "🧸", 699, "Huggable 40cm plush teddy in child-safe, non-toxic fur from the Indian soft-toy maker; surface washable."],
    ["Philips Avent Natural Response Bottle 260ml (Twin Pack)", "Philips Avent", "Feeding", "🍼", 1099, "Twin pack of anti-colic bottles with Natural Response teats that release milk only as baby actively drinks; BPA-free."],
  ],
  books: [
    ["The Midnight Library — Matt Haig (Paperback)", "Canongate", "Fiction", "📕", 499, "Matt Haig's bestselling novel about Nora Seed and the infinite library between life and death — over ten million copies sold worldwide."],
    ["Introduction to Algorithms, 4th Edition (CLRS)", "MIT Press", "Academic", "📗", 1995, "The definitive algorithms reference by Cormen, Leiserson, Rivest and Stein — updated fourth edition with new material on machine-learning and online algorithms."],
    ["Harry Potter and the Philosopher's Stone (Paperback)", "Bloomsbury", "Children", "📚", 550, "The book that started it all — Harry discovers he is a wizard and boards the Hogwarts Express. Bloomsbury children's edition."],
    ["Amar Chitra Katha: Mahabharata (3-Volume Set)", "Amar Chitra Katha", "Comics", "📔", 1999, "India's great epic retold across classic comics collected in three hardbound volumes — an Amar Chitra Katha bestseller for generations."],
    ["Atomic Habits — James Clear (Paperback)", "Penguin Random House", "Non-fiction", "📒", 899, "James Clear's #1 bestseller on building good habits through tiny changes — the four laws of behaviour change, over 20 million copies sold."],
    ["Manorama Yearbook 2026", "Malayala Manorama", "Reference", "🗺️", 1500, "India's bestselling general-knowledge annual — current affairs, science, sports and civil-services prep across 1,000+ pages."],
  ],
  automotive: [
    ["MRF ZLX 185/65 R15 Tubeless Car Tyre", "MRF", "Accessories", "🛞", 6499, "Tubeless radial from India's largest tyre maker with a tread pattern optimised for low noise, wet grip and long mileage; fits popular sedans and hatchbacks."],
    ["3M Auto Specialty Cream Wax (220g)", "3M", "Car care", "🧽", 599, "Carnauba-based cream wax that restores deep gloss and adds a protective layer against UV and water spots."],
    ["Qubo Dash Cam Pro (Full HD, WiFi)", "Qubo", "Electronics", "📹", 5990, "Full-HD dash camera from Hero Electronix with WiFi app connectivity, G-sensor emergency recording, loop recording and a 140° wide-angle lens."],
    ["Bosch GSB 500 RE Impact Drill Kit (100 Accessories)", "Bosch", "Tools", "🧰", 4499, "500W 13mm impact drill with a 100-piece accessory kit in a carry case — drills wood, metal and masonry for home DIY jobs."],
    ["Axor Apex Full Face Helmet", "Axor", "Bike gear", "🪖", 4999, "ISI and DOT certified full-face helmet with a quick-release visor mechanism and multi-density EPS liner from the Indian premium helmet brand."],
    ["Autofurnish PU Leather Car Seat Cover Set", "Autofurnish", "Accessories", "💺", 2799, "Universal-fit PU leather covers with cushioned padding and a wipe-clean finish for a factory-fresh cabin look."],
  ],
  health: [
    ["Omron HEM-7120 Automatic BP Monitor", "Omron", "Devices", "🩺", 2499, "Clinically validated upper-arm blood-pressure monitor with IntelliSense inflation and hypertension indicator, from the world's leading BP monitor brand."],
    ["HK Vitals Fish Oil 1000mg (60 Softgels)", "HK Vitals", "Supplements", "💊", 899, "Omega-3 fish oil with 180mg EPA and 120mg DHA per softgel for heart, brain and joint health; from HealthKart."],
    ["Carbamide Forte Melatonin 5mg (120 Tablets)", "Carbamide Forte", "Wellness", "😴", 899, "Melatonin 5mg with tagara extract for faster sleep onset and better sleep quality; non-habit-forming veg tablets."],
    ["Dabur Chyawanprash 1kg", "Dabur", "Ayurveda", "🌿", 425, "Ayurvedic immunity formulation with 40+ herbs including amla and ashwagandha — India's most trusted chyawanprash brand."],
    ["Slovic Resistance Bands Set of 5", "Slovic", "Wellness", "🤸", 799, "Five colour-coded loop bands from light to heavy resistance with a carry pouch — stretching, physio and strength workouts at home."],
    ["Apollo Pharmacy First Aid Kit", "Apollo Pharmacy", "First aid", "🩹", 649, "Compact family first-aid kit with antiseptic, dressings, bandages, scissors and burn-care essentials from India's largest pharmacy chain."],
  ],
  appliances: [
    ["LG 322L 3-Star Frost-Free Double Door Refrigerator", "LG", "Refrigerators", "🧊", 45999, "Frost-free double-door fridge with Smart Inverter Compressor, Multi Air Flow cooling and Express Freeze; 10-year compressor warranty."],
    ["Whirlpool 7.5kg 5-Star Top Load Washing Machine", "Whirlpool", "Washing", "🧺", 26990, "Fully automatic top loader with Hard Water Wash technology, ZPF that fills the drum faster at low water pressure, and Express Wash."],
    ['Sony Bravia 55" X64L 4K Ultra HD Smart TV', "Sony", "TVs", "📺", 74900, "55-inch 4K HDR LED with the X1 4K Processor, Dolby Audio and Google TV with hands-free voice search; supports Apple AirPlay."],
    ["Voltas 1.5 Ton 3-Star Inverter Split AC", "Voltas", "AC", "❄️", 52990, "1.5-ton inverter split AC with 100% copper condenser, adjustable cooling modes and turbo cooling — from India's No.1 AC brand, a Tata enterprise."],
    ["Philips STH3000 Handheld Garment Steamer", "Philips", "Kitchen", "🔥", 3495, "1000W handheld steamer that de-wrinkles garments vertically in minutes — no ironing board needed, safe on all fabrics."],
    ["Xiaomi Smart Air Purifier 4 Lite", "Xiaomi", "Kitchen", "🌬️", 14999, "True HEPA filtration for rooms up to 462 sq ft with 360° air intake, real-time AQI display and app plus voice control."],
  ],
  gaming: [
    ["Sony PlayStation 5 Slim Console (Disc, 1TB)", "Sony", "Consoles", "🎮", 54990, "PS5 Slim with 1TB SSD, 4K 120Hz output, ray tracing, Tempest 3D audio and the DualSense controller's haptic feedback and adaptive triggers."],
    ["Logitech G413 SE Mechanical Gaming Keyboard", "Logitech", "Accessories", "⌨️", 7995, "Full-size mechanical keyboard with tactile switches, PBT keycaps, white LED backlighting and 6-key rollover with anti-ghosting."],
    ["Razer DeathAdder Essential Gaming Mouse", "Razer", "Accessories", "🖱️", 2499, "Ergonomic esports mouse with a 6400 DPI optical sensor, 5 programmable buttons and mechanical switches rated for 10 million clicks."],
    ["God of War Ragnarök (PS5)", "PlayStation", "Games", "💿", 4999, "Kratos and Atreus journey across the Nine Realms as Ragnarök approaches — Santa Monica Studio's action epic with 4K HDR and DualSense features."],
    ['LG UltraGear 27" QHD 165Hz IPS Gaming Monitor', "LG", "PC", "🖥️", 27999, "27-inch QHD IPS panel with 165Hz refresh, 1ms response, HDR10 and AMD FreeSync Premium — sharp and fast for competitive play."],
    ["Meta Quest 3S 128GB VR Headset", "Meta", "VR", "🥽", 32990, "Standalone mixed-reality headset with Snapdragon XR2 Gen 2, Touch Plus controllers and full-colour passthrough — no PC or console required."],
  ],
};

// ── deterministic pseudo-randomness (stable across SSR/CSR) ──
function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const NOW = new Date();
function monthsAgoDate(m: number) {
  const d = new Date(NOW);
  d.setMonth(d.getMonth() - m);
  return d;
}
function monthLabel(d: Date) {
  return `${d.toLocaleString("en-US", { month: "short" })} '${String(d.getFullYear()).slice(2)}`;
}

function variantsFor(cat: string): Variant[] {
  if (cat === "fashion" || cat === "toys-baby") {
    return [
      { name: "Size", options: ["S", "M", "L", "XL"] },
      { name: "Color", options: ["Black", "Blue", "Beige"] },
    ];
  }
  if (cat === "electronics" || cat === "appliances" || cat === "gaming") {
    return [
      { name: "Edition", options: ["Base", "Plus", "Pro"] },
      { name: "Color", options: ["Midnight", "Silver"] },
    ];
  }
  return [];
}

function buildPriceHistory(mrp: number, price: number, months: number, rng: () => number): PricePoint[] {
  const n = Math.min(Math.max(months, 6), 24);
  const start = Math.round(mrp * (0.85 + rng() * 0.13));
  const points: PricePoint[] = [];
  for (let i = 0; i < n; i++) {
    const f = i / (n - 1);
    const trend = start + (price - start) * f;
    const noise = (rng() - 0.5) * 0.1 * trend;
    const p = Math.max(Math.round((trend + noise) / 10) * 10, Math.round(price * 0.7));
    const d = monthsAgoDate(n - 1 - i);
    points.push({ t: monthLabel(d), price: p, iso: d.toISOString() });
  }
  const last = points[points.length - 1];
  if (last) last.price = price;
  return points;
}

function buildDescription(title: string, brand: string, sub: string, cat: string): string {
  const intro = `Meet the ${title} from ${brand} — a standout in our ${sub.toLowerCase()} lineup, hand-picked by CogniBazaar Retail for shoppers who refuse to compromise.`;
  const body = `Engineered with premium materials and obsessive attention to detail, it blends everyday practicality with a design you'll be proud to own. Each unit passes a rigorous CogniBazaar Assured quality check before it reaches your door.`;
  const close = `Backed by transparent price history, easy 7-day returns and a 1-year warranty, the ${brand} ${sub.toLowerCase()} is built to deliver value long after the unboxing.`;
  return `${intro} ${body} ${close}`;
}

const CATEGORY_SPECS: Record<string, { label: string; values: string[] }[]> = {
  electronics: [
    { label: "Display", values: ['6.7" AMOLED 120Hz', '6.1" OLED 90Hz', '14" Retina'] },
    { label: "Battery", values: ["5000 mAh", "4500 mAh", "Up to 18 hrs"] },
    { label: "Connectivity", values: ["5G · Wi-Fi 6E", "Wi-Fi 6 · BT 5.3", "USB-C · BT 5.2"] },
    { label: "Warranty", values: ["1 year manufacturer"] },
  ],
  appliances: [
    { label: "Energy rating", values: ["5 Star", "4 Star", "3 Star"] },
    { label: "Capacity", values: ["320 L", "8 kg", "1.5 Ton"] },
    { label: "Power", values: ["220-240 V", "Inverter", "Low noise"] },
    { label: "Warranty", values: ["1 yr comprehensive + 10 yr compressor"] },
  ],
  fashion: [
    { label: "Material", values: ["Premium cotton", "Genuine leather", "Recycled poly-blend"] },
    { label: "Fit", values: ["Regular", "Slim", "Relaxed"] },
    { label: "Care", values: ["Machine wash cold", "Dry clean only", "Wipe clean"] },
    { label: "Origin", values: ["Made in India"] },
  ],
  beauty: [
    { label: "Skin type", values: ["All skin types", "Oily / combination", "Dry / sensitive"] },
    { label: "Formulation", values: ["Paraben-free", "Dermatologist tested", "Cruelty-free"] },
    { label: "Net quantity", values: ["30 ml", "50 ml", "100 ml"] },
    { label: "Shelf life", values: ["24 months"] },
  ],
  grocery: [
    { label: "Type", values: ["Organic", "Cold-pressed", "Single-origin"] },
    { label: "Net weight", values: ["1 kg", "500 g", "250 g"] },
    { label: "Dietary", values: ["Vegan", "Gluten-free", "No added preservatives"] },
    { label: "Shelf life", values: ["12 months"] },
  ],
  health: [
    { label: "Type", values: ["Clinically tested", "Doctor recommended", "Ayurvedic"] },
    { label: "Pack size", values: ["60 capsules", "Single unit", "Family pack"] },
    { label: "Usage", values: ["1-2 daily after meals", "As directed"] },
    { label: "Warranty", values: ["6 months on devices"] },
  ],
  "home-kitchen": [
    { label: "Material", values: ["Food-grade steel", "Memory foam", "BPA-free"] },
    { label: "Dimensions", values: ["Compact", "Queen size", "1 L"] },
    { label: "Care", values: ["Dishwasher safe", "Spot clean", "Hand wash"] },
    { label: "Warranty", values: ["2 years"] },
  ],
  sports: [
    { label: "Material", values: ["Anti-slip TPE", "Cast iron", "Breathable mesh"] },
    { label: "Level", values: ["Beginner-Pro", "All levels", "Intermediate"] },
    { label: "Weight", values: ["1.2 kg", "Adjustable", "Lightweight"] },
    { label: "Warranty", values: ["1 year"] },
  ],
  "toys-baby": [
    { label: "Age range", values: ["3+ years", "0-12 months", "6+ years"] },
    { label: "Safety", values: ["BIS certified", "Non-toxic", "Hypoallergenic"] },
    { label: "Material", values: ["ABS plastic", "Organic cotton", "Food-grade"] },
    { label: "Warranty", values: ["6 months"] },
  ],
  books: [
    { label: "Format", values: ["Paperback", "Hardcover", "Boxset"] },
    { label: "Language", values: ["English", "Bilingual"] },
    { label: "Pages", values: ["320", "560", "Illustrated"] },
    { label: "Publisher", values: ["Penguin Random House", "Bloomsbury", "MIT Press"] },
  ],
  automotive: [
    { label: "Compatibility", values: ["Universal fit", "Most sedans/SUVs", "Standard mount"] },
    { label: "Material", values: ["All-weather rubber", "ABS + steel", "Carbon-fibre finish"] },
    { label: "Installation", values: ["DIY · 10 min", "Plug & play"] },
    { label: "Warranty", values: ["1 year"] },
  ],
  gaming: [
    { label: "Refresh / response", values: ["165 Hz · 1 ms", "120 Hz", "Wireless 1000 Hz"] },
    { label: "Connectivity", values: ["USB-C · 2.4G", "Bluetooth + wired", "HDMI 2.1"] },
    { label: "RGB", values: ["16.8M per-key", "Zone lighting", "None"] },
    { label: "Warranty", values: ["2 years"] },
  ],
};

function buildSpecifications(
  cat: string,
  catName: string,
  product: { brand: string; subcategory: string; title: string; mrp: number },
  rng: () => number,
): SpecGroup[] {
  const flavored = (CATEGORY_SPECS[cat] ?? []).map((s) => ({
    label: s.label,
    value: s.values[Math.floor(rng() * s.values.length)] ?? s.values[0] ?? "—",
  }));
  return [
    {
      group: "General",
      items: [
        { label: "Brand", value: product.brand },
        { label: "Model", value: product.title },
        { label: "Category", value: catName },
        { label: "Type", value: product.subcategory },
        { label: "Seller", value: STORE.name },
        { label: "Country of origin", value: "India" },
      ],
    },
    {
      group: "Key specifications",
      items: flavored.length
        ? flavored
        : [
            { label: "MRP", value: `₹${product.mrp.toLocaleString("en-IN")}` },
            { label: "Warranty", value: "1 year" },
          ],
    },
    {
      group: "Box & support",
      items: [
        { label: "In the box", value: `1 × ${product.subcategory}, user guide, warranty card` },
        { label: "Returns", value: "7-day easy returns" },
        { label: "Support", value: "24×7 CogniBazaar care" },
      ],
    },
  ];
}

function buildShowcase(
  brand: string,
  sub: string,
  images: string[],
  rng: () => number,
): ShowcaseBlock[] {
  const blocks: ShowcaseBlock[] = [
    {
      title: "Crafted to impress",
      text: `Every ${sub.toLowerCase()} in the ${brand} range is finished with premium materials and a design language that feels effortlessly modern.`,
    },
    {
      title: "Built to last",
      text: "Stress-tested for real-world use and backed by a full manufacturer warranty, so it keeps performing day after day.",
    },
    {
      title: "Smarter shopping",
      text: "Transparent price history, CogniBazaar Assured quality checks and tracked courier delivery — value you can see.",
    },
  ];
  return blocks.map((b, i) => ({ ...b, image: images[(i + 1) % Math.max(1, images.length)] }));
}

function buildProduct(cat: string, seed: Seed, idx: number): Product {
  const [title, brand, sub, emoji, base, realDescription] = seed;
  const id = `p-${cat}-${idx + 1}`;
  const rng = mulberry32(hash(id));
  const mrp = base;
  const discount = 8 + Math.floor(rng() * 55);
  const price = Math.max(Math.round((mrp * (1 - discount / 100)) / 10) * 10, 49);
  const rating = Math.round((3.6 + rng() * 1.3) * 10) / 10;
  const ratingCount = 50 + Math.floor(rng() * 9950);
  const months = 6 + Math.floor(rng() * 30);
  const category = CATEGORIES.find((c) => c.slug === cat);
  const fastDelivery = rng() > 0.35;
  const dpct = Math.round(((mrp - price) / mrp) * 100);
  const inStock = rng() > 0.06;
  const stock = inStock ? 8 + Math.floor(rng() * 180) : 0;
  const images = imagesFor(cat, sub, hash(`${id}-img`) % 997);

  return {
    id,
    slug: title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, ""),
    title,
    brand,
    categorySlug: cat,
    subcategory: sub,
    emoji,
    gradient: category?.gradient ?? "bg-gradient-to-br from-violet-500/25 to-indigo-500/25",
    images,
    price,
    mrp,
    rating,
    ratingCount,
    inStock,
    stock,
    fastDelivery,
    assured: rng() > 0.4,
    registeredAt: monthsAgoDate(months).toISOString(),
    priceHistory: buildPriceHistory(mrp, price, months, mulberry32(hash(`${id}-ph`))),
    description: realDescription ?? buildDescription(title, brand, sub, cat),
    highlights: [
      `${brand} ${sub.toLowerCase()} engineered for everyday excellence`,
      "1-year manufacturer warranty included",
      dpct > 0 ? `Save ${dpct}% vs MRP — lowest in 3 months` : "Best price guaranteed",
      fastDelivery
        ? "Priority dispatch — usually collected by the courier the same day"
        : "Free delivery on orders of ₹499 or more",
      "7-day easy returns & CogniBazaar Assured quality check",
    ],
    specifications: buildSpecifications(
      cat,
      category?.name ?? cat,
      { brand, subcategory: sub, title, mrp },
      mulberry32(hash(`${id}-spec`)),
    ),
    showcase: buildShowcase(brand, sub, images, mulberry32(hash(`${id}-show`))),
    variants: variantsFor(cat),
    sellerId: STORE.id,
    sellerName: STORE.name,
  };
}

// Build the whole catalog once at module load.
export const PRODUCTS: Product[] = Object.entries(SEEDS).flatMap(([cat, seeds]) =>
  seeds.map((seed, i) => buildProduct(cat, seed, i)),
);

const BY_ID = new Map(PRODUCTS.map((p) => [p.id, p]));

export function getAllProducts() {
  return PRODUCTS;
}
export function getProductById(id: string) {
  return BY_ID.get(id);
}
export function getProductsByCategory(slug: string) {
  return PRODUCTS.filter((p) => p.categorySlug === slug);
}
export function getBrandsForCategory(slug: string) {
  return [...new Set(getProductsByCategory(slug).map((p) => p.brand))].sort();
}
export function getFeaturedProducts(n = 12) {
  return [...PRODUCTS].sort((a, b) => b.rating - a.rating).slice(0, n);
}
export function getRelatedProducts(p: Product, n = 6) {
  return getProductsByCategory(p.categorySlug)
    .filter((x) => x.id !== p.id)
    .slice(0, n);
}
// Newest products first (by registration date) — powers /new.
export function getNewArrivals(n = 24) {
  return [...PRODUCTS]
    .sort((a, b) => +new Date(b.registeredAt) - +new Date(a.registeredAt))
    .slice(0, n);
}
// Biggest discounts first — powers /deals.
export function getTopDeals(n = 24) {
  return [...PRODUCTS]
    .filter((p) => p.inStock)
    .sort((a, b) => (b.mrp - b.price) / b.mrp - (a.mrp - a.price) / a.mrp)
    .slice(0, n);
}

const REVIEW_AUTHORS = [
  "Aarav S.", "Priya M.", "Rohan K.", "Sneha R.", "Vikram J.", "Ananya T.",
  "Karthik N.", "Isha P.", "Devendra G.", "Meera V.",
];
const REVIEW_TITLES = [
  "Exceeded expectations", "Great value for money", "Solid build quality",
  "Does the job well", "Would buy again", "Premium feel", "Worth every rupee",
];
const REVIEW_BODIES = [
  "Delivery was quick and the product matches the description perfectly. Very happy with this purchase.",
  "Using it for a few weeks now — holds up really well. The price history tool helped me buy at the right time.",
  "Packaging was excellent and the quality is genuinely premium. Recommended to friends already.",
  "Good product overall. Minor quibbles but nothing that affects daily use.",
  "Fantastic experience end to end. CogniBazaar Assured really shows in the quality.",
];

export function getReviews(product: Product): Review[] {
  const rng = mulberry32(hash(`${product.id}-rev`));
  const count = 3 + Math.floor(rng() * 4);
  return Array.from({ length: count }, (_, i) => {
    const r = Math.min(5, Math.max(2, Math.round(product.rating + (rng() - 0.4) * 2)));
    const d = monthsAgoDate(Math.floor(rng() * 10));
    return {
      id: `${product.id}-r${i}`,
      author: REVIEW_AUTHORS[Math.floor(rng() * REVIEW_AUTHORS.length)] ?? "Verified Buyer",
      rating: r,
      title: REVIEW_TITLES[Math.floor(rng() * REVIEW_TITLES.length)] ?? "Nice product",
      body: REVIEW_BODIES[Math.floor(rng() * REVIEW_BODIES.length)] ?? "",
      date: d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }),
      verified: rng() > 0.2,
      helpful: Math.floor(rng() * 240),
    };
  });
}

export function priceStats(history: PricePoint[]) {
  const prices = history.map((h) => h.price);
  const lowest = Math.min(...prices);
  const highest = Math.max(...prices);
  const first = history[0]?.price ?? 0;
  const current = history[history.length - 1]?.price ?? 0;
  const avg = Math.round(prices.reduce((a, b) => a + b, 0) / Math.max(1, prices.length));
  const changePct = first > 0 ? Math.round(((current - first) / first) * 100) : 0;
  return { lowest, highest, avg, current, first, changePct, isLowest: current <= lowest };
}
