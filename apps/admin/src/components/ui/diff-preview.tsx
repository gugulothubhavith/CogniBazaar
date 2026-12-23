import { cn } from "@/lib/cn";
import { ArrowRight } from "lucide-react";
import type { ReactNode } from "react";

/**
 * Reusable "before / after" change preview for any admin entity.
 *
 * Renders the saved version and the working draft side-by-side using a
 * caller-supplied storefront-style `render`, and lists the fields that changed
 * (old → new) with each change highlighted — so an admin can confirm exactly
 * what an edit does to the storefront before saving. Saved changes then reflect
 * on the storefront automatically (ads/banners live-poll every ~10s).
 */

export type FieldDef<T> = {
  key: keyof T & string;
  label: string;
  /** Custom formatter for display (e.g. ₹, booleans, dates). */
  format?: (value: unknown) => string;
};

const defaultFormat = (v: unknown): string => {
  if (v === null || v === undefined || v === "") return "—";
  if (typeof v === "boolean") return v ? "Yes" : "No";
  if (Array.isArray(v)) return v.length ? v.join(", ") : "—";
  return String(v);
};

// Treat null / undefined / "" as equivalent so an empty optional field doesn't
// register as a spurious change (e.g. API `null` vs form default `""`).
const normalize = (v: unknown) =>
  v === undefined || v === null || v === "" ? null : v;
const changed = (a: unknown, b: unknown) =>
  JSON.stringify(normalize(a)) !== JSON.stringify(normalize(b));

export function diffFields<T extends Record<string, unknown>>(
  before: Partial<T> | null | undefined,
  after: Partial<T> | null | undefined,
  fields: FieldDef<T>[],
): { label: string; from: string; to: string }[] {
  if (!before || !after) return [];
  const out: { label: string; from: string; to: string }[] = [];
  for (const f of fields) {
    const a = before[f.key];
    const b = after[f.key];
    if (changed(a, b)) {
      const fmt = f.format ?? defaultFormat;
      out.push({ label: f.label, from: fmt(a), to: fmt(b) });
    }
  }
  return out;
}

function Pane({
  label,
  dim,
  children,
}: {
  label: string;
  dim?: boolean;
  children: ReactNode;
}) {
  return (
    <div>
      <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        {label}
      </p>
      <div
        className={cn(
          "rounded-2xl border border-border bg-background/40 p-3",
          dim && "opacity-70",
        )}
      >
        {children}
      </div>
    </div>
  );
}

export function DiffPreview<T extends Record<string, unknown>>({
  before,
  after,
  fields,
  render,
}: {
  /** The saved entity (null when creating a brand-new one). */
  before: T | null;
  /** The working draft currently in the editor. */
  after: T;
  fields: FieldDef<T>[];
  render: (value: T) => ReactNode;
}) {
  const changes = diffFields(before, after, fields);
  const isNew = !before;

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <Pane label={isNew ? "Before (none)" : "Before"} dim>
          {before ? (
            render(before)
          ) : (
            <div className="grid h-24 place-items-center text-sm text-muted-foreground">
              New item — nothing to compare
            </div>
          )}
        </Pane>
        <Pane label={isNew ? "After (new)" : "After"}>{render(after)}</Pane>
      </div>

      <div>
        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          {isNew ? "New item" : `${changes.length} change${changes.length === 1 ? "" : "s"}`}
        </p>
        {isNew ? (
          <p className="text-sm text-muted-foreground">
            This is a new entry — it will appear on the storefront once created.
          </p>
        ) : changes.length === 0 ? (
          <p className="text-sm text-muted-foreground">No fields changed yet.</p>
        ) : (
          <ul className="space-y-1.5">
            {changes.map((c) => (
              <li
                key={c.label}
                className="rounded-xl border border-warning/40 bg-warning/10 px-3 py-2"
              >
                <span className="text-sm font-semibold">{c.label}</span>
                <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs">
                  <span className="text-muted-foreground line-through">{c.from}</span>
                  <ArrowRight className="size-3 shrink-0 text-muted-foreground" />
                  <span className="font-medium text-foreground">{c.to}</span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
