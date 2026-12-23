import type { Config } from "tailwindcss";
// eslint-disable-next-line @typescript-eslint/no-var-requires
import preset from "../../packages/config/tailwind-preset.cjs";

export default {
  presets: [preset as Partial<Config>],
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
    "./lib/**/*.{ts,tsx}",
    "../../packages/ui/**/*.{ts,tsx}",
    "../../packages/brand/**/*.{ts,tsx}",
  ],
} satisfies Config;
