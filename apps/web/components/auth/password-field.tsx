"use client";

import { API } from "@/lib/api-base";
import { cn } from "@/lib/utils";
import { Eye, EyeOff } from "lucide-react";
import { useEffect, useId, useState } from "react";

/**
 * Password input with a live strength meter.
 *
 * The meter is advisory only — it mirrors the server's policy so the rules are
 * visible as the user types, but the server re-checks on every write path. A
 * client that skips this component cannot bypass anything.
 *
 * Assessment is debounced and asks the API rather than duplicating the rule set
 * in the browser: a second copy of the policy would drift, and users would be
 * told a password is fine only to have it rejected on submit.
 */

type Assessment = { valid: boolean; errors: string[]; score: number };

const LABELS = ["Very weak", "Weak", "Fair", "Strong", "Excellent"];
const BARS = [
  "bg-destructive",
  "bg-destructive",
  "bg-amber-500",
  "bg-emerald-500",
  "bg-emerald-400",
];

export function PasswordField({
  value,
  onChange,
  label = "Password",
  placeholder = "Choose a strong password",
  email,
  name,
  autoComplete = "new-password",
  showMeter = true,
  onValidityChange,
}: {
  value: string;
  onChange: (v: string) => void;
  label?: string;
  placeholder?: string;
  /** Account context, so the server can reject a password containing them. */
  email?: string;
  name?: string;
  autoComplete?: string;
  showMeter?: boolean;
  onValidityChange?: (valid: boolean) => void;
}) {
  const id = useId();
  const [show, setShow] = useState(false);
  const [assessment, setAssessment] = useState<Assessment | null>(null);

  useEffect(() => {
    if (!showMeter || !value) {
      setAssessment(null);
      onValidityChange?.(false);
      return;
    }
    const controller = new AbortController();
    // Debounced: one request per pause, not per keystroke.
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`${API}/api/auth/password/strength`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ password: value, email, name }),
          signal: controller.signal,
        });
        if (!res.ok) return;
        const data = (await res.json()) as Assessment;
        setAssessment(data);
        onValidityChange?.(data.valid);
      } catch {
        // Offline or rate limited — stay silent and let the server decide on submit.
      }
    }, 350);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
    // onValidityChange is a stable callback at every call site.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, email, name, showMeter]);

  const score = assessment?.score ?? 0;

  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          type={show ? "text" : "password"}
          value={value}
          autoComplete={autoComplete}
          placeholder={placeholder}
          onChange={(e) => onChange(e.target.value)}
          className="h-11 w-full rounded-xl border border-input bg-secondary/40 px-3.5 pr-11 text-sm outline-none transition-colors placeholder:text-muted-foreground/50 focus:border-primary focus:ring-2 focus:ring-primary/25"
        />
        <button
          type="button"
          onClick={() => setShow((s) => !s)}
          aria-label={show ? "Hide password" : "Show password"}
          className="absolute inset-y-0 right-0 grid w-11 place-items-center text-muted-foreground hover:text-foreground"
        >
          {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
        </button>
      </div>

      {showMeter && value ? (
        <div className="space-y-1.5 pt-0.5">
          <div className="flex items-center gap-1.5">
            {[0, 1, 2, 3].map((i) => (
              <span
                key={i}
                className={cn(
                  "h-1 flex-1 rounded-full transition-colors",
                  i < score ? BARS[score] : "bg-border",
                )}
              />
            ))}
            <span className="w-20 shrink-0 text-right text-xs text-muted-foreground">
              {LABELS[score]}
            </span>
          </div>
          {assessment && assessment.errors.length > 0 ? (
            <ul className="space-y-0.5 text-xs text-muted-foreground">
              {assessment.errors.map((e) => (
                <li key={e}>• {e}</li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
