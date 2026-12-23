"use client";

import type { PricePoint } from "@/lib/data/catalog";
import { RANGES, type RangeKey, analysePriceHistory, priceTicks } from "@/lib/data/price-analytics";
import { cn, formatINR } from "@/lib/utils";
import { Activity, ArrowDown, ArrowUp, Minus, TrendingDown, TrendingUp } from "lucide-react";
import { useId, useMemo, useState } from "react";

/**
 * Price history.
 *
 * The platform's central promise is that a discount here is provable, so this
 * has to answer "is this a good price?" rather than just draw a line. It shows
 * where today sits in the product's own range, how the price behaves, and what
 * actually changed and when.
 *
 * Interaction is pointer-based (so it works under a finger, not only a mouse)
 * and keyboard-navigable, and every number the chart draws is also written out
 * in text for anyone who cannot see it.
 */

const W = 720;
const H = 260;
const PAD = { top: 18, right: 16, bottom: 26, left: 58 };

const TONE: Record<string, { chip: string; dot: string; text: string }> = {
  great: {
    chip: "border-success/40 bg-success/10",
    dot: "bg-success",
    text: "text-success",
  },
  good: {
    chip: "border-success/30 bg-success/5",
    dot: "bg-success",
    text: "text-success",
  },
  fair: {
    chip: "border-border bg-secondary/50",
    dot: "bg-muted-foreground",
    text: "text-foreground",
  },
  poor: {
    chip: "border-destructive/40 bg-destructive/10",
    dot: "bg-destructive",
    text: "text-destructive",
  },
};

export function PriceHistoryChart({
  history,
  registeredAt,
  mrp,
  price,
}: {
  history: PricePoint[];
  registeredAt: string;
  /** List price, drawn as a reference line so a "discount" can be judged. */
  mrp?: number;
  /** Today's price, used by the empty state before any history exists. */
  price?: number;
}) {
  const [range, setRange] = useState<RangeKey>("all");
  const [cursor, setCursor] = useState<number | null>(null);
  const gradientId = useId();
  const clipId = useId();

  const months = RANGES.find((r) => r.key === range)?.months ?? null;
  const analysis = useMemo(
    () => analysePriceHistory(history, { months, mrp }),
    [history, months, mrp],
  );

  // Ranges that would collapse the series to a single point are not offered —
  // a one-point "chart" implies a trend that isn't there.
  const available = useMemo(
    () => RANGES.filter((r) => analysePriceHistory(history, { months: r.months }) !== null),
    [history],
  );

  // Too new to have a history. Say that plainly instead of drawing a curve
  // through invented points — an unearned chart is worse than no chart on a
  // storefront that promises provable pricing.
  if (!analysis) return <NoHistoryYet registeredAt={registeredAt} mrp={mrp} price={price} />;

  const { points, current, min, max, average, position, vsAverage, trend, volatility, changes } =
    analysis;
  const n = points.length;

  // The list price is drawn inside the plot only when it sits close enough to
  // the observed range. On a narrow window — say the last three months of a
  // product that has fallen a long way — stretching the axis up to a distant
  // MRP squashes the actual price line into a flat smear at the bottom, which
  // costs more than the reference line is worth. The saving is still stated in
  // words above, so nothing is lost by leaving the line out.
  // Measured against the observed spread, not the peak: what matters is how far
  // the axis would have to stretch relative to the movement being shown.
  const observedSpread = max - min;
  const showMrpLine = Boolean(mrp && mrp > min && mrp - max <= observedSpread * 0.5);
  const top = showMrpLine && mrp ? Math.max(max, mrp) : max;
  const bottom = min;
  const span = Math.max(1, top - bottom);
  // A little headroom, so the peak isn't welded to the frame.
  const padded = { lo: bottom - span * 0.08, hi: top + span * 0.08 };
  const scaleY = (p: number) =>
    H - PAD.bottom - ((p - padded.lo) / (padded.hi - padded.lo)) * (H - PAD.top - PAD.bottom);
  const scaleX = (i: number) => PAD.left + (i / (n - 1)) * (W - PAD.left - PAD.right);

  const line = points
    .map((p, i) => `${i === 0 ? "M" : "L"}${scaleX(i).toFixed(1)},${scaleY(p.price).toFixed(1)}`)
    .join(" ");
  const area = `${line} L${scaleX(n - 1).toFixed(1)},${H - PAD.bottom} L${scaleX(0).toFixed(1)},${H - PAD.bottom} Z`;

  const ticks = priceTicks(padded.lo, padded.hi, 4);
  const active = cursor ?? n - 1;
  const activePoint = points[active];
  const previousPoint = active > 0 ? points[active - 1] : null;
  const activeDelta = previousPoint ? activePoint.price - previousPoint.price : 0;
  const tone = TONE[analysis.verdict.tone];

  /** Map a pointer position to the nearest data point. */
  const pointerToIndex = (clientX: number, target: SVGSVGElement) => {
    const box = target.getBoundingClientRect();
    const ratio = (clientX - box.left) / box.width;
    const svgX = ratio * W;
    const step = (W - PAD.left - PAD.right) / (n - 1);
    return Math.max(0, Math.min(n - 1, Math.round((svgX - PAD.left) / step)));
  };

  const launch = new Date(registeredAt).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

  return (
    <section className="rounded-2xl border border-border bg-card/40 p-5">
      {/* ── Header: verdict + range picker ── */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h3 className="font-display text-lg font-bold">Price history</h3>
          <p className="text-xs text-muted-foreground">
            Tracked since {launch} · {history.length} recorded prices
          </p>
        </div>

        {/* A real fieldset, so the range buttons are announced as one labelled
            group. The legend carries the label for screen readers and is hidden
            visually — the buttons themselves already read as a range picker. */}
        <fieldset className="flex rounded-xl border border-border bg-secondary/40 p-1">
          <legend className="sr-only">Time range</legend>
          {available.map((r) => (
            <button
              key={r.key}
              type="button"
              onClick={() => {
                setRange(r.key);
                setCursor(null);
              }}
              aria-pressed={range === r.key}
              className={cn(
                "rounded-lg px-2.5 py-1 text-xs font-semibold transition",
                range === r.key
                  ? "bg-card text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {r.label}
            </button>
          ))}
        </fieldset>
      </div>

      {/* ── The verdict, stated plainly ── */}
      <div className={cn("mt-4 rounded-xl border p-4", tone.chip)}>
        <div className="flex items-start gap-3">
          <span className={cn("mt-1.5 size-2 shrink-0 rounded-full", tone.dot)} aria-hidden />
          <div className="min-w-0 flex-1">
            <p className={cn("font-display text-base font-bold", tone.text)}>
              {analysis.verdict.headline}
            </p>
            <p className="mt-0.5 text-sm text-muted-foreground">{analysis.verdict.detail}</p>
          </div>
          <div className="shrink-0 text-right">
            <p className="font-display text-xl font-extrabold">{formatINR(current)}</p>
            {analysis.offMrp !== null ? (
              <p className="text-xs text-muted-foreground">
                {analysis.offMrp.toFixed(0)}% off list price
              </p>
            ) : null}
          </div>
        </div>

        {/* Position within the product's own range — the single most useful
            number, and the one a headline discount cannot fake. */}
        <div className="mt-3">
          <div className="relative h-1.5 rounded-full bg-gradient-to-r from-success/70 via-warning/70 to-destructive/70">
            <span
              className="absolute top-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-background bg-foreground shadow"
              style={{ left: `${Math.min(100, Math.max(0, position))}%` }}
              aria-hidden
            />
          </div>
          <div className="mt-1.5 flex justify-between text-[11px] text-muted-foreground">
            <span>Lowest {formatINR(min)}</span>
            <span>Highest {formatINR(max)}</span>
          </div>
        </div>
      </div>

      {/* ── Stats ── */}
      <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Average" value={formatINR(Math.round(average))}>
          <Delta value={vsAverage} invert />
        </Stat>
        <Stat label="Lowest" value={formatINR(min)} />
        <Stat label="Trend over period" value={`${trend >= 0 ? "+" : ""}${trend.toFixed(1)}%`}>
          {trend > 1 ? (
            <TrendingUp className="size-3.5 text-destructive" />
          ) : trend < -1 ? (
            <TrendingDown className="size-3.5 text-success" />
          ) : (
            <Minus className="size-3.5 text-muted-foreground" />
          )}
        </Stat>
        <Stat label="Volatility" value={`${volatility.toFixed(1)}%`}>
          <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
            <Activity className="size-3" />
            {changes} big move{changes === 1 ? "" : "s"}
          </span>
        </Stat>
      </dl>

      {/* ── Chart ── */}
      <div className="relative mt-5">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="w-full touch-pan-y"
          role="img"
          aria-label={`Price history: currently ${formatINR(current)}, ranging from ${formatINR(min)} to ${formatINR(max)} with an average of ${formatINR(Math.round(average))}.`}
          onPointerMove={(e) => setCursor(pointerToIndex(e.clientX, e.currentTarget))}
          onPointerDown={(e) => setCursor(pointerToIndex(e.clientX, e.currentTarget))}
          onPointerLeave={() => setCursor(null)}
        >
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="hsl(var(--primary))" stopOpacity="0.3" />
              <stop offset="100%" stopColor="hsl(var(--primary))" stopOpacity="0" />
            </linearGradient>
            <clipPath id={clipId}>
              <rect x={PAD.left} y={0} width={W - PAD.left - PAD.right} height={H} />
            </clipPath>
          </defs>

          {/* Price gridlines, labelled */}
          {ticks.map((t) => (
            <g key={t}>
              <line
                x1={PAD.left}
                x2={W - PAD.right}
                y1={scaleY(t)}
                y2={scaleY(t)}
                stroke="hsl(var(--border))"
                strokeDasharray="3 6"
              />
              <text
                x={PAD.left - 8}
                y={scaleY(t)}
                textAnchor="end"
                dominantBaseline="middle"
                className="fill-muted-foreground text-[11px]"
              >
                {formatINR(t)}
              </text>
            </g>
          ))}

          {/* List price, so a claimed discount has something to be measured against */}
          {showMrpLine && mrp ? (
            <g clipPath={`url(#${clipId})`}>
              <line
                x1={PAD.left}
                x2={W - PAD.right}
                y1={scaleY(mrp)}
                y2={scaleY(mrp)}
                stroke="hsl(var(--muted-foreground))"
                strokeDasharray="2 4"
                strokeOpacity="0.7"
              />
              <text
                x={W - PAD.right}
                y={scaleY(mrp) - 5}
                textAnchor="end"
                className="fill-muted-foreground text-[10px] font-medium"
              >
                List price {formatINR(mrp)}
              </text>
            </g>
          ) : null}

          {/* Average */}
          <line
            x1={PAD.left}
            x2={W - PAD.right}
            y1={scaleY(average)}
            y2={scaleY(average)}
            stroke="hsl(var(--primary))"
            strokeOpacity="0.45"
            strokeDasharray="6 4"
          />

          <path d={area} fill={`url(#${gradientId})`} />
          <path
            d={line}
            fill="none"
            stroke="hsl(var(--primary))"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Extremes */}
          <circle
            cx={scaleX(analysis.lowIndex)}
            cy={scaleY(min)}
            r="4.5"
            className="fill-success"
          />
          <circle
            cx={scaleX(analysis.highIndex)}
            cy={scaleY(max)}
            r="4.5"
            className="fill-destructive"
          />

          {/* Crosshair */}
          {cursor !== null ? (
            <g>
              <line
                x1={scaleX(active)}
                x2={scaleX(active)}
                y1={PAD.top}
                y2={H - PAD.bottom}
                stroke="hsl(var(--primary))"
                strokeOpacity="0.45"
              />
              <circle
                cx={scaleX(active)}
                cy={scaleY(activePoint.price)}
                r="6"
                className="fill-primary"
                stroke="hsl(var(--background))"
                strokeWidth="2.5"
              />
            </g>
          ) : (
            <circle
              cx={scaleX(n - 1)}
              cy={scaleY(current)}
              r="5"
              className="fill-primary"
              stroke="hsl(var(--background))"
              strokeWidth="2.5"
            />
          )}
        </svg>

        {/* Keyboard access: the SVG itself is not focusable, so the cursor is
            driven by a real control that screen readers announce. */}
        <input
          type="range"
          min={0}
          max={n - 1}
          value={active}
          onChange={(e) => setCursor(Number(e.target.value))}
          aria-label="Move through the price history"
          aria-valuetext={`${activePoint.t}: ${formatINR(activePoint.price)}`}
          className="mt-1 w-full cursor-pointer accent-[hsl(var(--primary))] opacity-0 focus-visible:opacity-100"
        />

        {cursor !== null ? (
          <div
            className="pointer-events-none absolute top-0 z-10 rounded-xl border border-border bg-popover px-3 py-2 text-xs shadow-xl"
            style={{
              left: `${(scaleX(active) / W) * 100}%`,
              transform:
                active < n / 4
                  ? "translateX(0)"
                  : active > (3 * n) / 4
                    ? "translateX(-100%)"
                    : "translateX(-50%)",
            }}
          >
            <p className="font-display text-sm font-bold">{formatINR(activePoint.price)}</p>
            <p className="text-muted-foreground">{activePoint.t}</p>
            {previousPoint ? (
              <p
                className={cn(
                  "mt-0.5 inline-flex items-center gap-0.5 font-medium",
                  activeDelta > 0
                    ? "text-destructive"
                    : activeDelta < 0
                      ? "text-success"
                      : "text-muted-foreground",
                )}
              >
                {activeDelta > 0 ? (
                  <ArrowUp className="size-3" />
                ) : activeDelta < 0 ? (
                  <ArrowDown className="size-3" />
                ) : null}
                {activeDelta === 0
                  ? "No change"
                  : `${formatINR(Math.abs(activeDelta))} vs ${previousPoint.t}`}
              </p>
            ) : null}
          </div>
        ) : null}
      </div>

      {/* Date axis */}
      <div className="relative mt-1 h-4 text-[11px] text-muted-foreground">
        <span className="absolute left-0">{points[0]?.t}</span>
        {n > 3 ? (
          <span className="absolute left-1/2 -translate-x-1/2">
            {points[Math.floor((n - 1) / 2)]?.t}
          </span>
        ) : null}
        <span className="absolute right-0">{points[n - 1]?.t}</span>
      </div>

      {/* ── What actually changed ── */}
      {analysis.moves.length > 0 ? (
        <details className="mt-5 border-t border-border pt-4">
          <summary className="cursor-pointer text-sm font-semibold">
            Notable price changes{" "}
            <span className="font-normal text-muted-foreground">({analysis.moves.length})</span>
          </summary>
          <ul className="mt-3 space-y-2">
            {analysis.moves.slice(0, 6).map((m) => (
              <li key={m.point.iso} className="flex items-center gap-3 text-sm">
                <span
                  className={cn(
                    "inline-flex w-20 shrink-0 items-center gap-1 rounded-md px-2 py-0.5 text-xs font-semibold",
                    m.delta < 0
                      ? "bg-success/15 text-success"
                      : "bg-destructive/15 text-destructive",
                  )}
                >
                  {m.delta < 0 ? <ArrowDown className="size-3" /> : <ArrowUp className="size-3" />}
                  {Math.abs(m.pct).toFixed(1)}%
                </span>
                <span className="text-muted-foreground">{m.point.t}</span>
                <span className="ml-auto font-medium">{formatINR(m.point.price)}</span>
              </li>
            ))}
          </ul>
        </details>
      ) : null}

      <p className="mt-4 text-[11px] leading-relaxed text-muted-foreground">
        Prices are recorded monthly from the day this product was listed. Figures cover this listing
        only and exclude delivery, coupons and platform fees.
      </p>
    </section>
  );
}

/**
 * Shown for a product listed too recently to have a price history.
 *
 * It still carries the facts we genuinely have — today's price and the saving
 * against list price — and is explicit that tracking has only just begun.
 */
function NoHistoryYet({
  registeredAt,
  mrp,
  price,
}: {
  registeredAt: string;
  mrp?: number;
  price?: number;
}) {
  const listed = new Date(registeredAt);
  const listedLabel = Number.isNaN(listed.getTime())
    ? null
    : listed.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
  const off = mrp && price && mrp > price ? ((mrp - price) / mrp) * 100 : null;

  return (
    <section className="rounded-2xl border border-border bg-card/40 p-5">
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-secondary text-muted-foreground">
          <Activity className="size-5" />
        </span>
        <div className="min-w-0">
          <h3 className="font-display text-lg font-bold">Price history</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            We record this product's price every month{listedLabel ? ` from ${listedLabel}` : ""},
            when it was listed. There isn't a full month of data yet, so there's nothing to chart —
            rather than show you a trend we haven't actually measured.
          </p>
        </div>
      </div>

      {price ? (
        <dl className="mt-4 grid grid-cols-2 gap-3">
          <div className="rounded-xl border border-border bg-secondary/30 p-3">
            <dt className="text-[11px] text-muted-foreground">Price today</dt>
            <dd className="mt-0.5 font-display text-base font-bold">{formatINR(price)}</dd>
          </div>
          {mrp ? (
            <div className="rounded-xl border border-border bg-secondary/30 p-3">
              <dt className="text-[11px] text-muted-foreground">List price</dt>
              <dd className="mt-0.5 flex items-center gap-1.5">
                <span className="font-display text-base font-bold">{formatINR(mrp)}</span>
                {off !== null ? (
                  <span className="text-[11px] font-medium text-success">−{off.toFixed(0)}%</span>
                ) : null}
              </dd>
            </div>
          ) : null}
        </dl>
      ) : null}

      <p className="mt-4 text-[11px] text-muted-foreground">
        Set a price alert on this product and we'll tell you the moment it moves.
      </p>
    </section>
  );
}

function Stat({
  label,
  value,
  children,
}: {
  label: string;
  value: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="rounded-xl border border-border bg-secondary/30 p-3">
      <dt className="text-[11px] text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 flex items-center gap-1.5">
        <span className="font-display text-base font-bold">{value}</span>
        {children}
      </dd>
    </div>
  );
}

/** A signed percentage. `invert` marks lower-is-better (below average is good). */
function Delta({ value, invert = false }: { value: number; invert?: boolean }) {
  const good = invert ? value < 0 : value > 0;
  if (Math.abs(value) < 0.1) {
    return <span className="text-[11px] text-muted-foreground">at average</span>;
  }
  return (
    <span
      className={cn("text-[11px] font-medium", good ? "text-success" : "text-destructive")}
      title="Current price against the average for this period"
    >
      {value > 0 ? "+" : ""}
      {value.toFixed(1)}%
    </span>
  );
}
