import type { Config } from "tailwindcss";

const c = (v: string) => `hsl(var(--${v}) / <alpha-value>)`;

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        background: c("background"),
        foreground: c("foreground"),
        card: c("card"),
        primary: { DEFAULT: c("primary"), foreground: c("primary-foreground") },
        muted: { DEFAULT: c("muted"), foreground: c("muted-foreground") },
        destructive: { DEFAULT: c("destructive"), foreground: c("destructive-foreground") },
        success: c("success"),
        ring: c("primary"),
        // Hairline border used everywhere (paper at ~12% opacity, like hookd.vercel.app)
        line: "hsl(var(--foreground) / 0.12)",
        border: "hsl(var(--foreground) / 0.12)",
        input: "hsl(var(--foreground) / 0.12)",
      },
      fontFamily: {
        sans: ["var(--font-montserrat)", "ui-sans-serif", "system-ui", "sans-serif"],
      },
      borderRadius: { sm: "0.5rem", md: "0.75rem", lg: "1rem", xl: "1.25rem" },
    },
  },
  plugins: [],
};

export default config;
