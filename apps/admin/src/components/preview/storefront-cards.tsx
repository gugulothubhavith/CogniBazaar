import { ProductThumb } from "@/components/product-thumb";
import { cn, formatINR } from "@/lib/cn";

/**
 * Storefront-accurate mini renderers used by the admin before/after preview.
 * Each mirrors the real storefront markup (gradient promo cards, hero banners,
 * product cards, category tiles, coupon chips) so what the admin sees in the
 * preview matches what shoppers will see once the change is saved.
 *
 * Props are intentionally loose (the editor passes partial form drafts).
 */

type AdLike = {
  title?: string | null;
  subtitle?: string | null;
  emoji?: string | null;
  image?: string | null;
  gradient?: string | null;
  href?: string | null;
};

export function AdCard({ ad }: { ad: AdLike }) {
  return (
    <div
      className={cn(
        "relative flex aspect-[3/4] flex-col justify-between overflow-hidden rounded-xl bg-gradient-to-br p-3",
        ad.gradient || "from-violet-500/30 to-fuchsia-500/30",
      )}
    >
      {ad.image ? (
        // biome-ignore lint/performance/noImgElement: admin preview of an arbitrary URL
        <img
          src={ad.image}
          alt=""
          className="absolute inset-0 size-full object-cover opacity-80"
        />
      ) : null}
      <div className="relative text-2xl">{ad.emoji || "🛍️"}</div>
      <div className="relative">
        <p className="line-clamp-2 text-sm font-bold">{ad.title || "Ad title"}</p>
        <p className="line-clamp-1 text-xs text-muted-foreground">{ad.subtitle || "Subtitle"}</p>
      </div>
    </div>
  );
}

type BannerLike = {
  title?: string | null;
  subtitle?: string | null;
  cta?: string | null;
  gradient?: string | null;
  image?: string | null;
};

export function BannerCard({ banner }: { banner: BannerLike }) {
  return (
    <div
      className={cn(
        "relative flex min-h-[7rem] flex-col justify-between overflow-hidden rounded-2xl border border-border p-4 text-white bg-gradient-to-br",
        banner.gradient || "from-violet-600 to-fuchsia-600",
      )}
    >
      {banner.image ? (
        // biome-ignore lint/performance/noImgElement: admin preview of an arbitrary URL
        <img src={banner.image} alt="" className="absolute inset-0 size-full object-cover opacity-50" />
      ) : null}
      <div className="relative">
        <p className="font-display text-lg font-bold leading-tight">{banner.title || "Banner title"}</p>
        {banner.subtitle && <p className="mt-1 text-sm text-white/85">{banner.subtitle}</p>}
      </div>
      {banner.cta && (
        <span className="relative mt-3 inline-flex w-fit items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold backdrop-blur">
          {banner.cta} →
        </span>
      )}
    </div>
  );
}

type CampaignLike = {
  name?: string | null;
  headline?: string | null;
  subheadline?: string | null;
  ctaLabel?: string | null;
  gradient?: string | null;
  image?: string | null;
  placement?: string | null;
  type?: string | null;
};

export function CampaignCard({ campaign }: { campaign: CampaignLike }) {
  return (
    <div
      className={cn(
        "relative flex min-h-[8rem] flex-col justify-end overflow-hidden rounded-2xl border border-border p-4 text-white bg-gradient-to-br",
        campaign.gradient || "from-violet-600 to-fuchsia-600",
      )}
    >
      {campaign.image ? (
        // biome-ignore lint/performance/noImgElement: admin preview of an arbitrary URL
        <img src={campaign.image} alt="" className="absolute inset-0 size-full object-cover opacity-50" />
      ) : null}
      <div className="relative">
        {campaign.type && (
          <span className="mb-1 inline-block rounded-full bg-white/20 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide">
            {String(campaign.type).replace(/_/g, " ")}
          </span>
        )}
        <p className="font-display text-xl font-extrabold leading-tight">
          {campaign.headline || campaign.name || "Campaign headline"}
        </p>
        {campaign.subheadline && (
          <p className="mt-1 text-sm text-white/85">{campaign.subheadline}</p>
        )}
        {campaign.ctaLabel && (
          <span className="mt-3 inline-flex w-fit items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-bold text-violet-700">
            {campaign.ctaLabel} →
          </span>
        )}
      </div>
    </div>
  );
}

type ProductLike = {
  title?: string | null;
  brand?: string | null;
  emoji?: string | null;
  /** Resolved gallery. Optional because the editor previews a half-filled draft. */
  images?: string[] | null;
  price?: number | null;
  mrp?: number | null;
  subcategory?: string | null;
};

export function ProductPreviewCard({ product }: { product: ProductLike }) {
  const price = product.price ?? 0;
  const mrp = product.mrp ?? 0;
  const off = mrp > 0 && mrp > price ? Math.round(((mrp - price) / mrp) * 100) : 0;
  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-card/40">
      {/* The preview is meant to show an admin what a shopper sees — a bare
          emoji tile misrepresented every card on the live storefront. */}
      <ProductThumb
        src={product.images?.[0]}
        alt={product.title || "Product"}
        emoji={product.emoji || "📦"}
        size="aspect-[4/3] w-full"
        emojiClass="text-5xl"
        className="rounded-none"
      />
      <div className="p-3">
        <p className="text-[11px] text-muted-foreground">{product.brand || "Brand"}</p>
        <p className="line-clamp-2 text-sm font-semibold">{product.title || "Product title"}</p>
        <div className="mt-1.5 flex items-center gap-2">
          <span className="font-bold">{formatINR(price)}</span>
          {off > 0 && (
            <>
              <span className="text-xs text-muted-foreground line-through">{formatINR(mrp)}</span>
              <span className="text-xs font-semibold text-success">{off}% off</span>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

type CategoryLike = {
  name?: string | null;
  emoji?: string | null;
  imageUrl?: string | null;
};

export function CategoryTile({ category }: { category: CategoryLike }) {
  return (
    <div className="relative grid aspect-square place-items-center overflow-hidden rounded-2xl border border-border bg-secondary/40">
      {category.imageUrl ? (
        // biome-ignore lint/performance/noImgElement: admin preview of an arbitrary URL
        <img src={category.imageUrl} alt="" className="absolute inset-0 size-full object-cover" />
      ) : null}
      <div className="relative flex flex-col items-center gap-1">
        <span className="text-4xl">{category.emoji || "🏷️"}</span>
        <span className="text-sm font-semibold">{category.name || "Category"}</span>
      </div>
    </div>
  );
}

type CouponLike = {
  code?: string | null;
  description?: string | null;
  type?: string | null;
  value?: number | null;
  minSubtotal?: number | null;
};

export function CouponChip({ coupon }: { coupon: CouponLike }) {
  const valueLabel =
    coupon.type === "percent"
      ? `${coupon.value ?? 0}% OFF`
      : coupon.type === "fixed"
        ? `${formatINR(coupon.value ?? 0)} OFF`
        : coupon.type === "free_shipping"
          ? "FREE SHIPPING"
          : "OFFER";
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-dashed border-primary/50 bg-primary/5 p-4">
      <div className="grid size-12 shrink-0 place-items-center rounded-xl bg-primary/15 text-primary">
        🎟️
      </div>
      <div className="min-w-0">
        <p className="font-mono text-sm font-bold uppercase tracking-wide">
          {coupon.code || "CODE"}
        </p>
        <p className="text-xs font-semibold text-success">{valueLabel}</p>
        {coupon.description && (
          <p className="line-clamp-1 text-xs text-muted-foreground">{coupon.description}</p>
        )}
        {coupon.minSubtotal ? (
          <p className="text-[11px] text-muted-foreground">
            Min. order {formatINR(coupon.minSubtotal)}
          </p>
        ) : null}
      </div>
    </div>
  );
}
