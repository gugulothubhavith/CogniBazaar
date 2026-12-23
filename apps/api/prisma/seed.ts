import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { synthesizeGallery } from "../src/catalog/product-images";

// Load apps/api/.env so DATABASE_URL is set at runtime (Prisma CLI loads it; tsx does not).
try {
  (process as { loadEnvFile?: (path?: string) => void }).loadEnvFile?.();
} catch {
  /* .env optional when the variable is already present in the environment */
}

const prisma = new PrismaClient();

type Seed = [
  title: string,
  brand: string,
  sub: string,
  emoji: string,
  base: number,
  description?: string,
];

// Real category images (Unsplash — already whitelisted by the storefront image host
// allow-list). emoji is kept as a graceful fallback. commissionPct/commissionEnabled
// drive the per-category sale commission and are fully editable from admin.
const IMG = (id: string) => `https://images.unsplash.com/photo-${id}?w=600&q=80&auto=format&fit=crop`;
const CATEGORIES = [
  { slug: "electronics", name: "Electronics", emoji: "📱", imageUrl: IMG("1498049794561-7780e7231661"), commissionPct: 6, commissionEnabled: true },
  { slug: "fashion", name: "Fashion", emoji: "👗", imageUrl: IMG("1445205170230-053b83016050"), commissionPct: 12, commissionEnabled: true },
  { slug: "home-kitchen", name: "Home & Kitchen", emoji: "🏠", imageUrl: IMG("1556911220-bff31c812dba"), commissionPct: 10, commissionEnabled: true },
  { slug: "grocery", name: "Grocery", emoji: "🛒", imageUrl: IMG("1542838132-92c53300491e"), commissionPct: 5, commissionEnabled: true },
  { slug: "beauty", name: "Beauty", emoji: "💄", imageUrl: IMG("1596462502278-27bfdc403348"), commissionPct: 11, commissionEnabled: true },
  { slug: "sports", name: "Sports & Fitness", emoji: "🏋️", imageUrl: IMG("1517836357463-d25dfeac3438"), commissionPct: 9, commissionEnabled: true },
  { slug: "toys-baby", name: "Toys & Baby", emoji: "🧸", imageUrl: IMG("1515488042361-ee00e0ddd4e4"), commissionPct: 9, commissionEnabled: true },
  { slug: "books", name: "Books", emoji: "📚", imageUrl: IMG("1512820790803-83ca734da794"), commissionPct: 8, commissionEnabled: true },
  { slug: "automotive", name: "Automotive", emoji: "🚗", imageUrl: IMG("1492144534655-ae79c964c9d7"), commissionPct: 9, commissionEnabled: true },
  { slug: "health", name: "Health", emoji: "💊", imageUrl: IMG("1505751172876-fa1923c5c528"), commissionPct: 9, commissionEnabled: true },
  { slug: "appliances", name: "Appliances", emoji: "🔌", imageUrl: IMG("1556909114-f6e7ad7d3136"), commissionPct: 7, commissionEnabled: true },
  { slug: "gaming", name: "Gaming", emoji: "🎮", imageUrl: IMG("1542751371-adc38448a05e"), commissionPct: 9, commissionEnabled: true },
];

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

function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

// ── Deterministic local embedding (MUST match EmbeddingService.localEmbed) ──
// Seeded product vectors must live in the same vector space as query vectors so
// semantic search works offline right after seeding. Keep this in lockstep with
// apps/api/src/embedding/embedding.service.ts (LOCAL_DIMS, FNV-1a, signed hash).
const LOCAL_DIMS = 256;
function fnv1a32(s: string) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}
function localEmbed(text: string): number[] {
  const v = new Array(LOCAL_DIMS).fill(0);
  const clean = (text || "").trim();
  if (!clean) return v;
  const tokens = clean
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter(Boolean);
  const add = (term: string, w: number) => {
    const h = fnv1a32(term);
    const idx = h % LOCAL_DIMS;
    const sign = (h >>> 31) & 1 ? -1 : 1;
    v[idx] += sign * w;
  };
  for (let i = 0; i < tokens.length; i++) {
    add(tokens[i], 1);
    if (i + 1 < tokens.length) add(`${tokens[i]}_${tokens[i + 1]}`, 0.5);
  }
  let norm = 0;
  for (const x of v) norm += x * x;
  norm = Math.sqrt(norm) || 1;
  return v.map((x) => x / norm);
}
// Builds the searchable text for a product — MUST match CatalogService.productText.
function productText(p: {
  title: string;
  brand: string;
  subcategory: string;
  categorySlug: string;
  description?: string;
  highlights?: string[];
}): string {
  return [
    p.title,
    p.brand,
    p.subcategory,
    p.categorySlug,
    p.description ?? "",
    (p.highlights ?? []).join(" "),
  ]
    .filter(Boolean)
    .join(" ");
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

async function main() {
  // This seed is DESTRUCTIVE (it wipes every table). Never run it against a
  // production database, and don't re-wipe an already-populated one.
  if (process.env.NODE_ENV === "production" && process.env.FORCE_SEED !== "true") {
    throw new Error(
      "Refusing to seed in production — this deletes all data. Set FORCE_SEED=true only if you truly intend to.",
    );
  }
  const existingAdmin = await prisma.user.findFirst({ where: { role: "admin" } });
  if (existingAdmin && process.env.FORCE_SEED !== "true") {
    console.log("✔ Database already seeded (admin exists) — skipping. Set FORCE_SEED=true to reseed.");
    return;
  }

  console.log("🌱 Resetting database…");
  await prisma.subscriptionPayment.deleteMany();
  await prisma.sellerSubscription.deleteMany();
  await prisma.subscriptionPlan.deleteMany();
  await prisma.appSetting.deleteMany();
  await prisma.review.deleteMany();
  await prisma.orderItem.deleteMany();
  await prisma.order.deleteMany();
  await prisma.pricePoint.deleteMany();
  await prisma.product.deleteMany();
  await prisma.category.deleteMany();
  await prisma.address.deleteMany();
  await prisma.seller.deleteMany();
  await prisma.ad.deleteMany();
  await prisma.banner.deleteMany();
  await prisma.coupon.deleteMany();
  await prisma.notification.deleteMany();
  await prisma.notificationTemplate.deleteMany();
  await prisma.invoice.deleteMany();
  await prisma.complaint.deleteMany();
  await prisma.featureFlag.deleteMany();
  await prisma.appRelease.deleteMany();
  await prisma.user.deleteMany();

  const pw = (p: string) => bcrypt.hashSync(p, 10);
  // Seeded accounts skip the email-OTP gate — demo logins must work instantly.
  const verified = new Date();

  // Local development / evaluation accounts only. Never run default seed
  // credentials in production — set SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD in
  // `.env` to override the admin login.
  await prisma.user.create({
    data: {
      email: process.env.SEED_ADMIN_EMAIL ?? "admin@cognibazaar.dev",
      passwordHash: pw(process.env.SEED_ADMIN_PASSWORD ?? "Admin@1234"),
      name: process.env.SEED_ADMIN_NAME ?? "CogniBazaar Admin",
      role: "admin",
      emailVerifiedAt: verified,
    },
  });
  // Demo customer login kept for evaluation — no fabricated addresses/phone.
  const customer = await prisma.user.create({
    data: {
      email: "customer@cognibazaar.dev",
      passwordHash: pw("Demo@1234"),
      name: "Demo Customer",
      role: "customer",
      emailVerifiedAt: verified,
    },
  });

  for (const c of CATEGORIES) await prisma.category.create({ data: c });

  // Single demo seller — owns the entire catalog across every category.
  const sellerUser = await prisma.user.create({
    data: { email: "seller@cognibazaar.dev", passwordHash: pw("Seller@1234"), name: "Aarohi Verma", role: "seller", emailVerifiedAt: verified },
  });
  const seller = await prisma.seller.create({
    data: {
      userId: sellerUser.id,
      name: "CogniBazaar Retail",
      slug: "cognibazaar-retail",
      categorySlug: "all",
      gstin: "29ABCDE1234F1Z5",
      rating: 0, // earned from real customer reviews, not seeded
      status: "approved", // demo seller is pre-approved so its catalog is live
      tier: "platinum",
    },
  });
  const sellerId = seller.id;

  let totalProducts = 0;
  for (const c of CATEGORIES) {
    const seeds = SEEDS[c.slug] ?? [];
    for (let i = 0; i < seeds.length; i++) {
      const [title, brand, sub, emoji, base, description] = seeds[i];
      const idSeed = `${c.slug}-${i + 1}`;
      const rng = mulberry32(hash(idSeed));
      const mrp = base;
      const discount = 8 + Math.floor(rng() * 55);
      const price = Math.max(Math.round((mrp * (1 - discount / 100)) / 10) * 10, 49);
      const stock = 5 + Math.floor(rng() * 200);
      const baseSlug = title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
      const variants =
        c.slug === "fashion" || c.slug === "toys-baby"
          ? [{ name: "Size", options: ["S", "M", "L", "XL"] }, { name: "Color", options: ["Black", "Blue", "Beige"] }]
          : c.slug === "electronics" || c.slug === "appliances" || c.slug === "gaming"
            ? [{ name: "Edition", options: ["Base", "Plus", "Pro"] }, { name: "Color", options: ["Midnight", "Silver"] }]
            : [];

      const highlights = [
        `${brand} ${sub.toLowerCase()} engineered for everyday excellence`,
        "1-year manufacturer warranty included",
        discount > 0 ? `Save ${discount}% vs MRP` : "Best price guaranteed",
        "7-day easy returns & CogniBazaar Assured quality check",
      ];
      // Same text + encoder as CatalogService/EmbeddingService so semantic search works post-seed.
      const embedding = localEmbed(
        productText({ title, brand, subcategory: sub, categorySlug: c.slug, description, highlights }),
      );

      // Ratings, reviews and price history are REAL runtime data: ratings come
      // from moderated customer reviews, price points append whenever the price
      // changes. The catalog starts honestly at zero with one opening price point.
      await prisma.product.create({
        data: {
          slug: `${baseSlug}-${c.slug}-${i + 1}`,
          title,
          brand,
          description: description ?? null,
          categorySlug: c.slug,
          subcategory: sub,
          emoji,
          price,
          mrp,
          rating: 0,
          ratingCount: 0,
          stock,
          inStock: stock > 0,
          highlights: JSON.stringify(highlights),
          variants: JSON.stringify(variants),
          // Seeded here so a fresh database has imagery without a separate
          // backfill pass; keyed off the slug because the cuid isn't minted yet.
          images: JSON.stringify(
            synthesizeGallery(c.slug, sub, `${baseSlug}-${c.slug}-${i + 1}`),
          ),
          embedding: JSON.stringify(embedding),
          sellerId,
          registeredAt: NOW,
          priceHistory: { create: [{ date: NOW, price }] },
        },
      });
      totalProducts++;
    }
  }

  const ADS: [string, string, string, string, string][] = [
    ["Electronics Sale", "Launch discounts", "📱", "from-violet-500/30 to-indigo-500/30", "/category/electronics"],
    ["Fashion Fiesta", "Trending styles", "👗", "from-pink-500/30 to-rose-500/30", "/category/fashion"],
    ["Home Makeover", "Comfort upgrades", "🏠", "from-amber-500/30 to-orange-500/30", "/category/home-kitchen"],
    ["Fresh Daily", "Groceries in mins", "🛒", "from-green-500/30 to-emerald-500/30", "/category/grocery"],
    ["Glow Up", "Beauty bestsellers", "💄", "from-fuchsia-500/30 to-pink-500/30", "/category/beauty"],
    ["Get Fit", "Sports gear", "🏋️", "from-cyan-500/30 to-sky-500/30", "/category/sports"],
    ["Big Appliance Days", "Save on appliances", "🔌", "from-blue-500/30 to-indigo-500/30", "/category/appliances"],
    ["Game On", "Consoles & more", "🎮", "from-purple-500/30 to-violet-500/30", "/category/gaming"],
  ];
  for (let i = 0; i < ADS.length; i++) {
    const [title, subtitle, emoji, gradient, href] = ADS[i];
    await prisma.ad.create({
      data: { title, subtitle, emoji, gradient, href, column: i + 1, sortOrder: i, placement: "home", active: true },
    });
  }

  // Promo banners — consumed live by the storefront strip (apps/web PromoBanners).
  // gradient is a full Tailwind background class so the component can apply it directly.
  const BANNERS: {
    title: string;
    subtitle: string;
    cta: string;
    href: string;
    gradient: string;
    placement: string;
    image?: string;
  }[] = [
    {
      // Top header announcement strip — editable + on/off from the admin Banners page.
      title: "Launch offers are live — opening discounts across the store",
      subtitle: "",
      cta: "",
      href: "/deals",
      gradient: "bg-aurora",
      placement: "announcement",
    },
    // ── Hero carousel — placement "hero" ──
    {
      title: "CogniBazaar Launch Sale",
      subtitle: "Opening discounts on electronics, fashion, home & more.",
      cta: "Shop now",
      href: "/deals",
      gradient: "bg-gradient-to-r from-violet-700 via-fuchsia-700 to-rose-600",
      placement: "hero",
      image: "https://images.unsplash.com/photo-1607082348824-0a96f2a4b9da?w=1600&q=80",
    },
    {
      title: "Latest Tech, Lowest Prices",
      subtitle: "Phones, laptops & audio with transparent price history.",
      cta: "Explore electronics",
      href: "/category/electronics",
      gradient: "bg-gradient-to-r from-sky-700 to-indigo-700",
      placement: "hero",
      image: "https://images.unsplash.com/photo-1498049794561-7780e7231661?w=1600&q=80",
    },
    {
      title: "Fashion Days — From ₹99",
      subtitle: "Trending styles for every moment.",
      cta: "Shop fashion",
      href: "/category/fashion",
      gradient: "bg-gradient-to-r from-emerald-600 to-teal-700",
      placement: "hero",
      image: "https://images.unsplash.com/photo-1483985988355-763728e1935b?w=1600&q=80",
    },
    {
      title: "Launch sale is live",
      subtitle: "Opening discounts across electronics, fashion & home.",
      cta: "Shop the sale",
      href: "/categories",
      gradient: "bg-gradient-to-br from-violet-600 to-fuchsia-600",
      placement: "strip",
    },
    {
      title: "AI price intelligence",
      subtitle: "See full price history and buy at the perfect moment.",
      cta: "Explore deals",
      href: "/category/electronics",
      gradient: "bg-gradient-to-br from-cyan-600 to-sky-700",
      placement: "strip",
    },
    {
      title: "Become a seller",
      subtitle: "Reach shoppers across India on the B2B2C marketplace.",
      cta: "Open your store",
      href: "/seller",
      gradient: "bg-gradient-to-br from-amber-500 to-orange-600",
      placement: "strip",
    },
  ];
  for (let i = 0; i < BANNERS.length; i++) {
    const b = BANNERS[i];
    await prisma.banner.create({
      data: { ...b, active: true, sortOrder: i },
    });
  }

  // Discount coupons — redeemable at the storefront cart, managed in admin.
  const COUPONS = [
    { code: "WELCOME10", description: "10% off your first order", type: "percent", value: 10, minSubtotal: 999, maxDiscount: 2000 },
    { code: "MEGA500", description: "Flat ₹500 off over ₹4,999", type: "fixed", value: 500, minSubtotal: 4999 },
    { code: "FREESHIP", description: "Free shipping, no minimum", type: "free_shipping", value: 0, minSubtotal: 0 },
    { code: "COGNIPAY", description: "Extra 5% off with CogniPay", type: "percent", value: 5, minSubtotal: 0, maxDiscount: 1000 },
    { code: "B2G1", description: "Buy 2 get 1 — applied at checkout", type: "bxgy", value: 0, minSubtotal: 0, buyQty: 2, getQty: 1 },
    // Subscription-scoped coupons (redeemed at seller plan checkout, not the cart).
    { code: "SELLER20", description: "20% off any seller subscription", type: "percent", value: 20, minSubtotal: 0, maxDiscount: 2000, applicableTo: "subscriptions" },
    { code: "AISTART", description: "₹200 off the AI Cogni plan", type: "fixed", value: 200, minSubtotal: 0, applicableTo: "subscriptions", planKey: "ai_cogni" },
  ];
  for (const c of COUPONS) {
    await prisma.coupon.create({ data: { ...c, active: true } });
  }

  // ── Seller subscription plans (admin-controlled). ──
  // Business Seller is COMPULSORY to publish products; AI Cogni unlocks AI tools.
  await prisma.subscriptionPlan.create({
    data: {
      key: "business_seller",
      name: "Business Seller",
      description: "Required to list and sell products on CogniBazaar. Unlocks your storefront, product publishing, orders & payouts.",
      priceMonthly: 599,
      priceHalf: 2999,
      priceYearly: 4999,
      required: true,
      enabled: true,
      features: JSON.stringify([
        "Publish unlimited products",
        "Live storefront & order management",
        "Payouts & analytics dashboard",
        "Priority seller support",
      ]),
    },
  });
  await prisma.subscriptionPlan.create({
    data: {
      key: "ai_cogni",
      name: "AI Cogni",
      description: "Unlock the AI seller toolkit — AI product descriptions, SEO copy and smart price recommendations.",
      priceMonthly: 129,
      priceHalf: 649,
      priceYearly: 999,
      required: false,
      enabled: true,
      features: JSON.stringify([
        "AI product description writer",
        "AI SEO title & keywords",
        "AI smart price recommendations",
        "Unlimited AI generations",
      ]),
    },
  });

  // ── Platform configuration (admin-controlled key/value settings). ──
  const SETTINGS: { key: string; value: unknown; category: string; description: string }[] = [
    { key: "platform_fee", value: { enabled: true, amount: 2 }, category: "monetization", description: "Flat fee (₹) added to every order." },
    { key: "commission", value: { enabled: true, defaultPct: 10 }, category: "monetization", description: "Global default sale commission % when a category has none." },
    { key: "subscriptions_enabled", value: { enabled: true }, category: "monetization", description: "Master switch for seller subscription plans & gating." },
    { key: "ai_gating_enabled", value: { enabled: true }, category: "monetization", description: "Require the AI Cogni plan to use seller AI tools." },
  ];
  for (const s of SETTINGS) {
    await prisma.appSetting.create({
      data: { key: s.key, value: JSON.stringify(s.value), category: s.category, description: s.description },
    });
  }

  // Notification templates (transactional + promotional) — managed in admin.
  const TEMPLATES = [
    { key: "welcome", name: "Welcome", channel: "email", category: "transactional", subject: "Welcome to CogniBazaar, {{name}}!", body: "Your account is ready. Start exploring AI-powered deals." },
    { key: "order_placed", name: "Order placed", channel: "email", category: "transactional", subject: "Order {{orderId}} confirmed", body: "Thanks {{name}}! We've received your order of ₹{{total}}." },
    { key: "order_shipped", name: "Order shipped", channel: "push", category: "transactional", subject: "Your order is on the way", body: "Order {{orderId}} shipped — track it live." },
    { key: "price_drop", name: "Price drop alert", channel: "push", category: "promotional", subject: "Price drop on {{product}}", body: "An item on your wishlist just dropped to ₹{{price}}." },
    { key: "flash_sale", name: "Flash sale", channel: "in_app", category: "promotional", subject: "Flash sale live now", body: "Limited-time deals are live — don't miss out!" },
  ];
  for (const t of TEMPLATES) {
    await prisma.notificationTemplate.create({ data: { ...t, active: true } });
  }
  // One real broadcast notification tied to the live launch banner. Order /
  // review / complaint notifications are generated at runtime by real events.
  await prisma.notification.create({
    data: { userId: null, channel: "in_app", type: "promo", title: "Launch offers are live", body: "Opening discounts across electronics, fashion & home.", href: "/deals" },
  });

  // Feature flags = real config toggles (not demo content). Flags for
  // capabilities the platform doesn't have yet must default OFF.
  const FLAGS: [string, string, boolean][] = [
    ["new_3d_pdp", "Immersive 3D product viewer on product pages", true],
    ["price_alerts", "Price-drop alerts on wishlist items", true],
    ["ai_recommendations", "AI-personalized recommendations", false],
    ["festive_theme", "Festive storefront theme", false],
    // Delivery speed is the courier's promise, not ours — the platform has no
    // owned last-mile network, so there is no same-day flag to turn on.
    ["courier_eta_ranges", "Show courier-estimated delivery ranges on listings", true],
  ];
  for (const [key, description, enabled] of FLAGS) {
    await prisma.featureFlag.create({ data: { key, description, enabled } });
  }

  // No seeded complaints or app releases — the admin queues start empty and
  // fill with real tickets / real published releases.

  console.log(
    `✅ Seeded: ${totalProducts} products · ${CATEGORIES.length} categories · 1 seller · ${ADS.length} ads · ${FLAGS.length} flags`,
  );
  if (process.env.SEED_ADMIN_PASSWORD) {
    console.log("   Admin: configured via SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD");
  } else {
    console.log("   Admin: admin@cognibazaar.dev / Admin@1234");
    console.log("   Customer: customer@cognibazaar.dev / Demo@1234");
    console.log("   Seller: seller@cognibazaar.dev / Seller@1234");
  }
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });
