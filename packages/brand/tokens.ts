/** CogniBazaar brand tokens (temporary brand — replace logo/colors when final). */
export const brand = {
  name: "CogniBazaar",
  tagline: "The intelligent marketplace.",
  domain: "cognibazaar.dev",
  colors: {
    aurora: { from: "#7C3AED", via: "#DB2777", to: "#06B6D4" },
    primary: "#7C3AED",
    primaryForeground: "#FFFFFF",
    accent: "#06B6D4",
    ink: "#0B0B14",
    paper: "#FFFFFF",
  },
  gradients: {
    aurora: "linear-gradient(135deg,#7C3AED 0%,#DB2777 45%,#06B6D4 100%)",
    auroraSoft: "linear-gradient(135deg,#7C3AED22 0%,#DB277722 45%,#06B6D422 100%)",
  },
} as const;

export type Brand = typeof brand;
