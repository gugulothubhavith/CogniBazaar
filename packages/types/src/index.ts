/**
 * @cognibazaar/types — shared API contracts (zod schemas + inferred TS types).
 *
 * Single source of truth for the request/response shapes exchanged between the
 * API (apps/api), storefront (apps/web), admin (apps/admin) and the mobile apps.
 * Schemas double as runtime validators; `z.infer` gives the static types.
 */
import { z } from "zod";

// ── Auth ──────────────────────────────────────────────────────────────────
export const roleSchema = z.enum(["customer", "seller", "admin"]);
export type Role = z.infer<typeof roleSchema>;

export const userSchema = z.object({
  id: z.string(),
  email: z.string().email(),
  name: z.string(),
  role: roleSchema,
  phone: z.string().nullish(),
  twoFactorEnabled: z.boolean().optional(),
  createdAt: z.string().datetime().optional(),
});
export type User = z.infer<typeof userSchema>;

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  name: z.string().min(1),
  role: z.enum(["customer", "seller"]).optional(),
});
export type RegisterInput = z.infer<typeof registerSchema>;

export const authResponseSchema = z.object({
  user: userSchema,
  accessToken: z.string(),
  refreshToken: z.string(),
});
export type AuthResponse = z.infer<typeof authResponseSchema>;

// ── Catalog ───────────────────────────────────────────────────────────────
export const categorySchema = z.object({
  id: z.string(),
  slug: z.string(),
  name: z.string(),
  emoji: z.string(),
  // Real category image (replaces the emoji on the storefront when present).
  imageUrl: z.string().nullish(),
  // Per-category sale commission (admin-controlled).
  commissionPct: z.number().optional(),
  commissionEnabled: z.boolean().optional(),
  _count: z.object({ products: z.number() }).optional(),
});
export type Category = z.infer<typeof categorySchema>;

export const variantSchema = z.object({
  name: z.string(),
  options: z.array(z.string()),
});
export type Variant = z.infer<typeof variantSchema>;

export const productSchema = z.object({
  id: z.string(),
  slug: z.string(),
  title: z.string(),
  brand: z.string(),
  categorySlug: z.string(),
  subcategory: z.string(),
  emoji: z.string(),
  /**
   * Resolved product gallery. The API has always sent this (see
   * CatalogService.shape), but it was missing from the contract, so the admin —
   * which types against this schema — had no field to read and fell back to
   * printing the emoji wherever a thumbnail belonged.
   */
  images: z.array(z.string()).default([]),
  price: z.number().int(),
  mrp: z.number().int(),
  discountPct: z.number().int(),
  rating: z.number(),
  ratingCount: z.number().int(),
  stock: z.number().int(),
  inStock: z.boolean(),
  highlights: z.array(z.string()).optional(),
  variants: z.array(variantSchema).optional(),
  sellerId: z.string(),
  sellerName: z.string().nullable(),
  registeredAt: z.string(),
});
export type Product = z.infer<typeof productSchema>;

export const productListSchema = z.object({
  items: z.array(productSchema),
  total: z.number().int(),
  page: z.number().int(),
  limit: z.number().int(),
});
export type ProductList = z.infer<typeof productListSchema>;

export const pricePointSchema = z.object({
  date: z.string(),
  price: z.number().int(),
});
export type PricePoint = z.infer<typeof pricePointSchema>;

export const sellerSchema = z.object({
  id: z.string(),
  name: z.string(),
  slug: z.string(),
  categorySlug: z.string(),
  rating: z.number(),
  gstin: z.string().nullish(),
  createdAt: z.string(),
  _count: z.object({ products: z.number() }).optional(),
});
export type Seller = z.infer<typeof sellerSchema>;

// ── Orders ────────────────────────────────────────────────────────────────
export const orderStatusSchema = z.enum([
  "placed",
  "packed",
  "shipped",
  "out_for_delivery",
  "delivered",
  "cancelled",
]);
export type OrderStatus = z.infer<typeof orderStatusSchema>;

export const orderItemSchema = z.object({
  id: z.string(),
  productId: z.string(),
  title: z.string(),
  emoji: z.string(),
  price: z.number().int(),
  qty: z.number().int().positive(),
});
export type OrderItem = z.infer<typeof orderItemSchema>;

export const orderSchema = z.object({
  id: z.string(),
  userId: z.string(),
  status: orderStatusSchema,
  total: z.number().int(),
  trackingId: z.string().nullish(),
  courier: z.string().nullish(),
  createdAt: z.string(),
  items: z.array(orderItemSchema),
});
export type Order = z.infer<typeof orderSchema>;

export const createOrderSchema = z.object({
  items: z.array(z.object({ productId: z.string(), qty: z.number().int().positive() })).min(1),
  addressId: z.string().optional(),
});
export type CreateOrderInput = z.infer<typeof createOrderSchema>;

// ── CMS: advertisements (8-column grid) ──────────────────────────────────
export const adSchema = z.object({
  id: z.string(),
  title: z.string(),
  subtitle: z.string().nullish(),
  emoji: z.string().nullish(),
  image: z.string().nullish(),
  href: z.string(),
  gradient: z.string(),
  placement: z.enum(["home", "category"]),
  column: z.number().int().min(1).max(8),
  active: z.boolean(),
  sortOrder: z.number().int(),
});
export type Ad = z.infer<typeof adSchema>;

export const createAdSchema = adSchema.partial({ id: true }).omit({ id: true });
export type CreateAdInput = z.infer<typeof createAdSchema>;

// ── CMS: feature flags / remote config ───────────────────────────────────
export const featureFlagSchema = z.object({
  id: z.string(),
  key: z.string(),
  enabled: z.boolean(),
  description: z.string().nullish(),
});
export type FeatureFlag = z.infer<typeof featureFlagSchema>;

// ── App releases (device update management) ──────────────────────────────
export const platformSchema = z.enum(["windows", "mac", "android", "ios"]);
export type Platform = z.infer<typeof platformSchema>;

export const appReleaseSchema = z.object({
  id: z.string(),
  platform: platformSchema,
  version: z.string(),
  channel: z.enum(["stable", "beta"]),
  mandatory: z.boolean(),
  notes: z.string().nullish(),
  rolloutPct: z.number().int().min(0).max(100),
  createdAt: z.string(),
});
export type AppRelease = z.infer<typeof appReleaseSchema>;

export const createReleaseSchema = z.object({
  platform: platformSchema,
  version: z.string().min(1),
  channel: z.enum(["stable", "beta"]).optional(),
  mandatory: z.boolean().optional(),
  notes: z.string().optional(),
  rolloutPct: z.number().int().min(0).max(100).optional(),
});
export type CreateReleaseInput = z.infer<typeof createReleaseSchema>;

// ── AI service contracts ──────────────────────────────────────────────────
export const aiForecastPointSchema = z.object({
  month: z.string(),
  predicted: z.number().int(),
  low: z.number().int(),
  high: z.number().int(),
});
export type AiForecastPoint = z.infer<typeof aiForecastPointSchema>;

export const aiPriceForecastSchema = z.object({
  productId: z.string(),
  current: z.number().int().optional(),
  trend: z.enum(["up", "down", "flat"]),
  confidence: z.number().optional(),
  forecast: z.array(aiForecastPointSchema),
  recommendation: z.string().optional(),
});
export type AiPriceForecast = z.infer<typeof aiPriceForecastSchema>;
