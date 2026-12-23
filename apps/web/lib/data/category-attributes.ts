import type { Product, ProductColor } from "@/lib/data/catalog";
import type { ProductDraft } from "@/lib/data/product-factory";

/**
 * Category-aware product attribute templates — the "deep research" layer.
 *
 * For each category (and, where it matters, each subcategory) we describe the
 * specification groups a well-listed product should carry, the non-colour
 * variant axes a seller typically offers (e.g. Storage, RAM), and a palette of
 * colours that fit the category. `applyCategoryTemplate` uses these to pre-fill
 * the seller editor so a Laptop listing asks for CPU/RAM/SSD/GPU while a Mobile
 * asks for Chipset/Camera/Battery — without the seller typing every label.
 *
 * This is storefront-only (the rich catalog lives in the client overlay); the
 * shapes mirror the `Product` fields so values round-trip through the editor.
 */

export type SpecTemplateGroup = { group: string; labels: string[] };
export type VariantAxis = { name: string; options: string[] };

export type CategoryTemplate = {
  /** Spec groups used as a baseline for every product in the category. */
  specGroups: SpecTemplateGroup[];
  /** Suggested non-colour variant axes (Storage, RAM, …). */
  variantAxes: VariantAxis[];
  /** Colours that suit the category (name → swatch hex). */
  commonColors: ProductColor[];
  /** Per-subcategory overrides merged on top of the category baseline. */
  subcategories?: Record<string, Partial<CategoryTemplate>>;
};

/** Canonical colour name → hex, used to render a swatch when only a name is known. */
export const NAMED_COLORS: Record<string, string> = {
  black: "#111114",
  "midnight black": "#0b0b10",
  "space grey": "#4b4f56",
  "space gray": "#4b4f56",
  graphite: "#3a3a3c",
  silver: "#d8dadc",
  white: "#f5f5f7",
  starlight: "#f0ead6",
  gold: "#e6c178",
  "rose gold": "#e7bcb0",
  blue: "#2f6fed",
  "navy blue": "#1f2a52",
  "sierra blue": "#a7c5e0",
  "pacific blue": "#2e4a62",
  green: "#3a7d44",
  "olive green": "#5a5a2c",
  "alpine green": "#52635a",
  red: "#d5232f",
  purple: "#7c3aed",
  "deep purple": "#5b4a73",
  yellow: "#f5c518",
  orange: "#f0801a",
  pink: "#ec4899",
  grey: "#8b8b9a",
  gray: "#8b8b9a",
  beige: "#dcccb4",
  brown: "#6b4a32",
  maroon: "#5a1a2b",
  teal: "#0d9488",
  cream: "#efe7d6",
  charcoal: "#36393f",
  titanium: "#878681",
};

/** Resolve a colour name to a swatch hex (falls back to a neutral grey). */
export function hexForColor(name: string): string {
  return NAMED_COLORS[name.trim().toLowerCase()] ?? "#8b8b9a";
}

const C = (name: string): ProductColor => ({ name, hex: hexForColor(name) });

const ELECTRONICS_COLORS = [
  C("Midnight Black"),
  C("Silver"),
  C("Space Grey"),
  C("Blue"),
  C("Gold"),
  C("Green"),
];

const FASHION_COLORS = [
  C("Black"),
  C("White"),
  C("Navy Blue"),
  C("Beige"),
  C("Maroon"),
  C("Grey"),
  C("Olive Green"),
  C("Brown"),
];

export const CATEGORY_TEMPLATES: Record<string, CategoryTemplate> = {
  electronics: {
    specGroups: [
      { group: "General", labels: ["Brand", "Model", "Model number", "In the box", "Warranty"] },
      { group: "Performance", labels: ["Processor", "RAM", "Storage"] },
      { group: "Display", labels: ["Screen size", "Resolution", "Type"] },
      { group: "Battery & power", labels: ["Battery", "Charging"] },
      { group: "Connectivity", labels: ["Bluetooth", "Wi-Fi", "Ports"] },
    ],
    variantAxes: [{ name: "Storage", options: ["128 GB", "256 GB", "512 GB"] }],
    commonColors: ELECTRONICS_COLORS,
    subcategories: {
      Mobiles: {
        specGroups: [
          { group: "General", labels: ["Brand", "Model", "Model number", "Launch year", "Warranty", "In the box"] },
          { group: "Display", labels: ["Size", "Resolution", "Type", "Refresh rate", "Protection"] },
          { group: "Performance", labels: ["Chipset", "CPU", "RAM", "Storage", "Expandable storage"] },
          { group: "Camera", labels: ["Rear camera", "Front camera", "Video", "Features"] },
          { group: "Battery & charging", labels: ["Capacity", "Fast charging", "Wireless charging"] },
          { group: "Network & SIM", labels: ["Network", "SIM type", "5G bands", "VoLTE"] },
          { group: "Software", labels: ["Operating system", "UI"] },
          { group: "Build & sensors", labels: ["Dimensions", "Weight", "Water resistance", "Sensors"] },
        ],
        variantAxes: [
          { name: "RAM", options: ["6 GB", "8 GB", "12 GB"] },
          { name: "Storage", options: ["128 GB", "256 GB", "512 GB"] },
        ],
      },
      Laptops: {
        specGroups: [
          { group: "General", labels: ["Brand", "Model", "Series", "Model number", "Warranty", "In the box"] },
          { group: "Processor", labels: ["CPU", "Cores", "Generation", "Base clock", "Turbo clock"] },
          { group: "Memory & storage", labels: ["RAM", "RAM type", "Expandable RAM", "SSD", "Storage type"] },
          { group: "Display", labels: ["Size", "Resolution", "Refresh rate", "Panel type", "Brightness", "Touchscreen"] },
          { group: "Graphics", labels: ["GPU", "GPU memory"] },
          { group: "Battery & power", labels: ["Battery", "Battery life", "Adapter"] },
          { group: "Connectivity & ports", labels: ["Wi-Fi", "Bluetooth", "USB-A", "USB-C", "HDMI", "Card reader"] },
          { group: "Physical", labels: ["Weight", "Dimensions", "Operating system", "Keyboard", "Backlit"] },
        ],
        variantAxes: [
          { name: "RAM", options: ["8 GB", "16 GB", "32 GB"] },
          { name: "Storage", options: ["512 GB SSD", "1 TB SSD"] },
        ],
      },
      Headphones: {
        specGroups: [
          { group: "General", labels: ["Brand", "Model", "Type", "Warranty", "In the box"] },
          { group: "Audio", labels: ["Driver size", "Frequency response", "Impedance", "Noise cancellation"] },
          { group: "Battery", labels: ["Playback time", "Charging time", "Fast charging"] },
          { group: "Connectivity", labels: ["Bluetooth version", "Range", "Codecs", "Microphone"] },
          { group: "Design", labels: ["Weight", "Water resistance", "Controls"] },
        ],
        variantAxes: [],
      },
      Cameras: {
        specGroups: [
          { group: "General", labels: ["Brand", "Model", "Type", "Warranty", "In the box"] },
          { group: "Sensor & image", labels: ["Sensor", "Megapixels", "ISO range", "Image processor"] },
          { group: "Lens", labels: ["Lens mount", "Focal length", "Aperture", "Stabilisation"] },
          { group: "Video", labels: ["Max resolution", "Frame rate", "Formats"] },
          { group: "Connectivity", labels: ["Wi-Fi", "Bluetooth", "Ports", "Card slot"] },
          { group: "Battery & build", labels: ["Battery", "Shots per charge", "Weight", "Weather sealing"] },
        ],
        variantAxes: [],
      },
      Wearables: {
        specGroups: [
          { group: "General", labels: ["Brand", "Model", "Compatibility", "Warranty", "In the box"] },
          { group: "Display", labels: ["Size", "Type", "Resolution", "Always-on display"] },
          { group: "Health & sensors", labels: ["Heart rate", "SpO2", "ECG", "Sleep tracking", "GPS"] },
          { group: "Battery", labels: ["Battery life", "Charging"] },
          { group: "Connectivity & build", labels: ["Bluetooth", "Water resistance", "Strap material", "Weight"] },
        ],
        variantAxes: [{ name: "Case size", options: ["40 mm", "44 mm"] }],
      },
      Tablets: {
        specGroups: [
          { group: "General", labels: ["Brand", "Model", "Warranty", "In the box"] },
          { group: "Display", labels: ["Size", "Resolution", "Type", "Refresh rate"] },
          { group: "Performance", labels: ["Chipset", "RAM", "Storage", "Expandable storage"] },
          { group: "Camera", labels: ["Rear camera", "Front camera"] },
          { group: "Battery & connectivity", labels: ["Battery", "Charging", "Wi-Fi", "Cellular", "Stylus support"] },
        ],
        variantAxes: [
          { name: "RAM", options: ["6 GB", "8 GB"] },
          { name: "Storage", options: ["128 GB", "256 GB"] },
          { name: "Connectivity", options: ["Wi-Fi", "Wi-Fi + Cellular"] },
        ],
      },
    },
  },

  appliances: {
    specGroups: [
      { group: "General", labels: ["Brand", "Model", "Type", "Capacity", "Warranty", "Installation"] },
      { group: "Performance", labels: ["Power consumption", "Energy rating", "Noise level"] },
      { group: "Features", labels: ["Key features", "Modes", "Smart control"] },
      { group: "Dimensions", labels: ["Width", "Height", "Depth", "Weight"] },
    ],
    variantAxes: [],
    commonColors: [C("White"), C("Silver"), C("Black"), C("Grey")],
    subcategories: {
      TVs: {
        specGroups: [
          { group: "General", labels: ["Brand", "Model", "Type", "Warranty", "In the box"] },
          { group: "Display", labels: ["Screen size", "Resolution", "Panel type", "Refresh rate", "HDR"] },
          { group: "Smart features", labels: ["Operating system", "Apps", "Voice assistant"] },
          { group: "Audio", labels: ["Speakers", "Output power", "Dolby"] },
          { group: "Connectivity", labels: ["HDMI ports", "USB ports", "Wi-Fi", "Bluetooth"] },
          { group: "Dimensions", labels: ["With stand", "Without stand", "Weight"] },
        ],
        variantAxes: [{ name: "Screen size", options: ['43"', '50"', '55"', '65"'] }],
      },
    },
  },

  fashion: {
    specGroups: [
      { group: "General", labels: ["Brand", "Material", "Pattern", "Fit", "Occasion"] },
      { group: "Care", labels: ["Wash care", "Country of origin"] },
      { group: "Size & fit", labels: ["Size", "Length", "Sleeve"] },
    ],
    variantAxes: [{ name: "Size", options: ["S", "M", "L", "XL", "XXL"] }],
    commonColors: FASHION_COLORS,
    subcategories: {
      Footwear: {
        specGroups: [
          { group: "General", labels: ["Brand", "Type", "Outer material", "Sole material", "Closure", "Occasion"] },
          { group: "Care & fit", labels: ["Care instructions", "Warranty", "Width"] },
        ],
        variantAxes: [{ name: "Size (UK)", options: ["6", "7", "8", "9", "10", "11"] }],
      },
      Watches: {
        specGroups: [
          { group: "General", labels: ["Brand", "Model", "Movement", "Warranty"] },
          { group: "Dial & case", labels: ["Dial colour", "Dial shape", "Case material", "Case diameter"] },
          { group: "Strap", labels: ["Strap material", "Strap colour", "Clasp"] },
          { group: "Features", labels: ["Water resistance", "Display", "Features"] },
        ],
        variantAxes: [],
      },
      Bags: {
        specGroups: [
          { group: "General", labels: ["Brand", "Type", "Material", "Capacity", "Warranty"] },
          { group: "Details", labels: ["Compartments", "Closure", "Laptop sleeve", "Dimensions"] },
        ],
        variantAxes: [],
      },
    },
  },

  "home-kitchen": {
    specGroups: [
      { group: "General", labels: ["Brand", "Material", "Type", "Warranty"] },
      { group: "Specifications", labels: ["Capacity", "Power", "Dimensions", "Weight"] },
      { group: "Care", labels: ["Care instructions", "In the box"] },
    ],
    variantAxes: [],
    commonColors: [C("Black"), C("White"), C("Silver"), C("Beige"), C("Teal")],
  },

  beauty: {
    specGroups: [
      { group: "General", labels: ["Brand", "Type", "Quantity", "Skin/Hair type", "Shelf life"] },
      { group: "Details", labels: ["Key ingredients", "Benefits", "How to use"] },
    ],
    variantAxes: [{ name: "Shade", options: [] }],
    commonColors: [],
  },

  grocery: {
    specGroups: [
      { group: "General", labels: ["Brand", "Type", "Net quantity", "Shelf life", "Country of origin"] },
      { group: "Details", labels: ["Ingredients", "Dietary preference", "Storage"] },
    ],
    variantAxes: [{ name: "Pack size", options: [] }],
    commonColors: [],
  },

  sports: {
    specGroups: [
      { group: "General", labels: ["Brand", "Type", "Material", "Warranty"] },
      { group: "Specifications", labels: ["Dimensions", "Weight", "Suitable for", "In the box"] },
    ],
    variantAxes: [{ name: "Size", options: ["S", "M", "L", "XL"] }],
    commonColors: FASHION_COLORS,
  },

  "toys-baby": {
    specGroups: [
      { group: "General", labels: ["Brand", "Type", "Material", "Age range", "Warranty"] },
      { group: "Safety & care", labels: ["Safety", "Care instructions", "In the box"] },
    ],
    variantAxes: [],
    commonColors: [C("Blue"), C("Pink"), C("Yellow"), C("Green"), C("Red")],
  },

  books: {
    specGroups: [
      { group: "General", labels: ["Author", "Publisher", "Language", "Edition", "Genre"] },
      { group: "Details", labels: ["Format", "Pages", "ISBN", "Publication year"] },
    ],
    variantAxes: [{ name: "Format", options: ["Paperback", "Hardcover", "eBook"] }],
    commonColors: [],
  },

  automotive: {
    specGroups: [
      { group: "General", labels: ["Brand", "Type", "Compatibility", "Material", "Warranty"] },
      { group: "Specifications", labels: ["Dimensions", "Weight", "In the box"] },
    ],
    variantAxes: [],
    commonColors: [C("Black"), C("Silver"), C("Grey")],
  },

  health: {
    specGroups: [
      { group: "General", labels: ["Brand", "Type", "Quantity", "Form", "Shelf life"] },
      { group: "Details", labels: ["Key ingredients", "Benefits", "Directions", "Warnings"] },
    ],
    variantAxes: [{ name: "Pack", options: [] }],
    commonColors: [],
  },

  gaming: {
    specGroups: [
      { group: "General", labels: ["Brand", "Model", "Platform", "Warranty", "In the box"] },
      { group: "Performance", labels: ["Processor", "Graphics", "Memory", "Storage"] },
      { group: "Connectivity", labels: ["Ports", "Wireless", "Controllers"] },
    ],
    variantAxes: [{ name: "Edition", options: ["Standard", "Bundle"] }],
    commonColors: [C("Black"), C("White")],
  },
};

/** Generic fallback for categories without a bespoke template. */
const FALLBACK_TEMPLATE: CategoryTemplate = {
  specGroups: [
    { group: "General", labels: ["Brand", "Type", "Material", "Warranty"] },
    { group: "Details", labels: ["Dimensions", "Weight", "In the box"] },
  ],
  variantAxes: [],
  commonColors: ELECTRONICS_COLORS,
};

/** Resolve the merged template for a category + (optional) subcategory. */
export function templateFor(categorySlug: string, subcategory?: string): CategoryTemplate {
  const base = CATEGORY_TEMPLATES[categorySlug] ?? FALLBACK_TEMPLATE;
  const sub = subcategory ? base.subcategories?.[subcategory] : undefined;
  if (!sub) return base;
  return {
    specGroups: sub.specGroups ?? base.specGroups,
    variantAxes: sub.variantAxes ?? base.variantAxes,
    commonColors: sub.commonColors ?? base.commonColors,
  };
}

/**
 * Fill a draft with the category/subcategory template. Non-destructive: existing
 * spec groups, variants and colours the seller already entered are preserved; the
 * template only adds the groups/axes that are missing (and only seeds empty rows).
 */
export function applyCategoryTemplate(draft: ProductDraft): Partial<ProductDraft> {
  const t = templateFor(draft.categorySlug, draft.subcategory);

  const existingGroups = new Set(draft.specifications.map((g) => g.group.toLowerCase()));
  const newGroups = t.specGroups
    .filter((g) => !existingGroups.has(g.group.toLowerCase()))
    .map((g) => ({ group: g.group, items: g.labels.map((label) => ({ label, value: "" })) }));
  const specifications: Product["specifications"] = [...draft.specifications, ...newGroups];

  const existingAxes = new Set(draft.variants.map((v) => v.name.toLowerCase()));
  const newAxes = t.variantAxes
    .filter((a) => a.name && !existingAxes.has(a.name.toLowerCase()))
    .map((a) => ({ name: a.name, options: a.options }));
  const variants: Product["variants"] = [...draft.variants, ...newAxes];

  return { specifications, variants };
}
