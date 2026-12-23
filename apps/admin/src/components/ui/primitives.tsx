import { cn } from "@/lib/cn";
import { Check, ChevronDown, Loader2 } from "lucide-react";
import { createPortal } from "react-dom";
import {
  type ButtonHTMLAttributes,
  Children,
  type HTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type TextareaHTMLAttributes,
  forwardRef,
  isValidElement,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";

// ── Button ──
type ButtonVariant = "aurora" | "primary" | "secondary" | "ghost" | "outline" | "destructive";
type ButtonSize = "sm" | "md" | "icon";

const BUTTON_VARIANTS: Record<ButtonVariant, string> = {
  aurora: "bg-aurora text-white shadow-glow hover:opacity-95",
  primary: "bg-primary text-primary-foreground hover:bg-primary/90",
  secondary: "bg-secondary text-secondary-foreground hover:bg-secondary/80",
  ghost: "hover:bg-secondary text-foreground",
  outline: "border border-border bg-transparent hover:bg-secondary",
  destructive: "bg-destructive text-destructive-foreground hover:bg-destructive/90",
};
const BUTTON_SIZES: Record<ButtonSize, string> = {
  sm: "h-8 px-3 text-xs gap-1.5 [&_svg]:size-3.5",
  md: "h-10 px-4 text-sm gap-2 [&_svg]:size-4",
  icon: "h-9 w-9 [&_svg]:size-4",
};

export const Button = forwardRef<
  HTMLButtonElement,
  ButtonHTMLAttributes<HTMLButtonElement> & {
    variant?: ButtonVariant;
    size?: ButtonSize;
    loading?: boolean;
  }
>(({ className, variant = "primary", size = "md", loading, children, disabled, ...props }, ref) => (
  <button
    ref={ref}
    disabled={disabled || loading}
    className={cn(
      "inline-flex items-center justify-center rounded-xl font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-50",
      BUTTON_VARIANTS[variant],
      BUTTON_SIZES[size],
      className,
    )}
    {...props}
  >
    {loading && <Loader2 className="animate-spin" />}
    {children}
  </button>
));
Button.displayName = "Button";

// ── Badge ──
type BadgeTone = "default" | "primary" | "accent" | "success" | "warning" | "destructive" | "muted";
const BADGE_TONES: Record<BadgeTone, string> = {
  default: "bg-secondary text-secondary-foreground",
  primary: "bg-primary/15 text-primary",
  accent: "bg-accent/15 text-accent",
  success: "bg-success/15 text-success",
  warning: "bg-warning/15 text-warning",
  destructive: "bg-destructive/15 text-destructive",
  muted: "bg-muted text-muted-foreground",
};
export function Badge({
  tone = "default",
  className,
  children,
}: {
  tone?: BadgeTone;
  className?: string;
  children: ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold",
        BADGE_TONES[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

// ── Card ──
export function Card({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn("rounded-2xl border border-border bg-card/40 backdrop-blur-sm", className)}
      {...props}
    />
  );
}

// ── Inputs ──
const fieldBase =
  "w-full rounded-xl border border-input bg-background/60 px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-shadow";

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(
  ({ className, ...props }, ref) => (
    <input ref={ref} className={cn(fieldBase, "h-10", className)} {...props} />
  ),
);
Input.displayName = "Input";

export const Textarea = forwardRef<
  HTMLTextAreaElement,
  TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, ...props }, ref) => (
  <textarea ref={ref} className={cn(fieldBase, "min-h-20", className)} {...props} />
));
Textarea.displayName = "Textarea";

/**
 * Custom popover Select — keeps the native `<Select><option>…` call signature
 * (value + onChange({target:{value}})) so every existing dropdown upgrades to a
 * styled, on-brand menu with zero call-site changes.
 *
 * The options list renders into a portal at document.body to avoid being
 * clipped by any parent `overflow: hidden` (cards, modals, sidebars).
 */
type Opt = { value: string; label: ReactNode; disabled?: boolean };

function readOptions(children: ReactNode): Opt[] {
  const out: Opt[] = [];
  for (const child of Children.toArray(children)) {
    if (!isValidElement(child)) continue;
    const el = child as { type?: unknown; props?: Record<string, unknown> };
    if (el.type === "option" && el.props) {
      out.push({
        value: String(el.props.value ?? ""),
        label: (el.props.children as ReactNode) ?? String(el.props.value ?? ""),
        disabled: Boolean(el.props.disabled),
      });
    }
  }
  return out;
}

type SelectProps = {
  value?: string | number | readonly string[];
  onChange?: (e: { target: { value: string } }) => void;
  children?: ReactNode;
  className?: string;
  disabled?: boolean;
  id?: string;
  name?: string;
  required?: boolean;
  "aria-label"?: string;
};

export function Select({ className, children, value, onChange, disabled }: SelectProps) {
  const options = readOptions(children);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const listId = useId();
  const current = options.find((o) => o.value === String(value ?? ""));

  // Outside click: close when clicking outside the root wrapper.
  // IMPORTANT: Do NOT close when the target is inside the portal listbox —
  // closed-by-portal would unmount the list before the option's `click` event
  // fires, silently dropping the onChange call.
  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      if (rootRef.current?.contains(e.target as Node)) return;
      if (listRef.current?.contains(e.target as Node)) return;
      setOpen(false);
    };
    // Use pointerdown with a short timeout so the click event that opened the
    // select doesn't immediately close it via event bubbling.
    const id = setTimeout(() => document.addEventListener("pointerdown", onPointer), 0);
    return () => {
      clearTimeout(id);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [open]);

  // Portal position: recalc when opening or on scroll/resize while open.
  const [style, setStyle] = useState<React.CSSProperties>({});
  useEffect(() => {
    if (!open) return;
    const update = () => {
      const btn = buttonRef.current;
      if (!btn) return;
      const r = btn.getBoundingClientRect();
      setStyle({
        position: "fixed",
        left: `${r.left}px`,
        top: `${r.bottom + 6}px`,
        width: `${r.width}px`,
        zIndex: 9999,
      });
    };
    update();
    window.addEventListener("scroll", update, true);
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update, true);
      window.removeEventListener("resize", update);
    };
  }, [open]);

  useEffect(() => {
    if (open) {
      const i = options.findIndex((o) => o.value === String(value ?? ""));
      setActive(i < 0 ? 0 : i);
    }
  }, [open, value, options]);

  const choose = (opt: Opt) => {
    if (opt.disabled) return;
    onChange?.({ target: { value: opt.value } });
    setOpen(false);
  };

  const onKey = (e: React.KeyboardEvent) => {
    if (disabled) return;
    if (e.key === "Escape") return setOpen(false);
    if (!open && (e.key === "Enter" || e.key === " " || e.key === "ArrowDown")) {
      e.preventDefault();
      return setOpen(true);
    }
    if (!open) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => Math.min(options.length - 1, a + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => Math.max(0, a - 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      const opt = options[active];
      if (opt) choose(opt);
    }
  };

  // Flips the portal list upward when the dropdown would overflow below the viewport.
  const portalStyle: React.CSSProperties = { ...style };
  if (open && style.top) {
    const btn = buttonRef.current;
    if (btn) {
      const r = btn.getBoundingClientRect();
      const spaceBelow = window.innerHeight - r.bottom;
      if (spaceBelow < 200 && r.top > 260) {
        portalStyle.top = `${r.top - 6}px`;
        portalStyle.transform = "translateY(-100%)";
      }
    }
  }

  return (
    <div ref={rootRef} className={cn("relative", className)}>
      <button
        ref={buttonRef}
        type="button"
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        disabled={disabled}
        onClick={() => !disabled && setOpen((o) => !o)}
        onKeyDown={onKey}
        className={cn(
          fieldBase,
          "flex h-10 cursor-pointer items-center justify-between gap-2 text-left",
          open && "ring-2 ring-ring",
          disabled && "pointer-events-none opacity-50",
        )}
      >
        <span className={cn("truncate", !current && "text-muted-foreground/70")}>
          {current?.label ?? "Select…"}
        </span>
        <ChevronDown
          className={cn("size-4 shrink-0 text-muted-foreground transition-transform", open && "rotate-180")}
        />
      </button>
      {open &&
        createPortal(
          <div
            ref={listRef}
            id={listId}
            role="listbox"
            style={portalStyle}
            className="max-h-64 overflow-auto overscroll-contain rounded-xl border border-border bg-popover/95 p-1 shadow-xl backdrop-blur-md"
          >
            {options.length === 0 && (
              <div className="px-3 py-2 text-sm text-muted-foreground">No options</div>
            )}
            {options.map((opt, i) => {
              const selected = opt.value === String(value ?? "");
              return (
                <button
                  type="button"
                  key={opt.value || i}
                  role="option"
                  aria-selected={selected}
                  disabled={opt.disabled}
                  onMouseEnter={() => setActive(i)}
                  onClick={() => choose(opt)}
                  className={cn(
                    "flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm transition-colors",
                    i === active && "bg-secondary",
                    selected && "font-semibold text-primary",
                    opt.disabled && "cursor-not-allowed opacity-40",
                  )}
                >
                  <span className="truncate">{opt.label}</span>
                  {selected && <Check className="size-4 shrink-0" />}
                </button>
              );
            })}
          </div>,
          document.body,
        )}
    </div>
  );
}
Select.displayName = "Select";

export function Field({
  label,
  hint,
  children,
}: { label: string; hint?: string; children: ReactNode }) {
  return (
    // biome-ignore lint/a11y/noLabelWithoutControl: the form control is passed in as `children` and is wrapped by this label
    <label className="block space-y-1.5">
      <span className="text-xs font-semibold text-muted-foreground">{label}</span>
      {children}
      {hint && <span className="block text-[11px] text-muted-foreground/70">{hint}</span>}
    </label>
  );
}

// ── Switch ──
export function Switch({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label?: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cn(
        "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
        checked ? "bg-primary" : "bg-secondary",
      )}
    >
      <span
        className={cn(
          "inline-block size-5 transform rounded-full bg-white shadow-sm transition-transform",
          checked ? "translate-x-[22px]" : "translate-x-0.5",
        )}
      />
    </button>
  );
}

// ── Spinner / empty / states ──
export function Spinner({ className }: { className?: string }) {
  return <Loader2 className={cn("size-5 animate-spin text-primary", className)} />;
}

export function StatePanel({
  icon,
  title,
  children,
}: {
  icon?: ReactNode;
  title: string;
  children?: ReactNode;
}) {
  return (
    <div className="grid place-items-center rounded-2xl border border-dashed border-border bg-card/30 px-6 py-16 text-center">
      {icon && <div className="mb-3 text-muted-foreground [&_svg]:size-8">{icon}</div>}
      <p className="font-display text-lg font-bold">{title}</p>
      {children && <div className="mt-1 max-w-md text-sm text-muted-foreground">{children}</div>}
    </div>
  );
}
