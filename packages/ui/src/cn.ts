import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

/** Tailwind-aware className merge used across the CogniBazaar UI. */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
