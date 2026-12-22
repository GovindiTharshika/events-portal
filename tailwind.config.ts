import type { Config } from "tailwindcss";
import tailwindcssAnimate from "tailwindcss-animate";

export default {
  darkMode: "class",
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ["var(--font-visuelt)", "system-ui", "sans-serif"],
      },
      colors: {
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        card: {
          DEFAULT: "hsl(var(--card-hsl))",
          foreground: "hsl(var(--card-foreground))",
        },
        popover: {
          DEFAULT: "hsl(var(--popover))",
          foreground: "hsl(var(--popover-foreground))",
        },
        primary: {
          DEFAULT: "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))",
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))",
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        accent: {
          DEFAULT: "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))",
        },
        destructive: {
          DEFAULT: "hsl(var(--destructive))",
          foreground: "hsl(var(--destructive-foreground))",
        },
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        // SESC brand (from sliitsesc.org) and design palette
        brand: {
          DEFAULT: "#253171",
          ink: "#111322",
          orange: "#FF6600",
          tint: "#E9EBF6",
        },
        surface: "#F6F7F9",
        line: "#ECEDF1",
        subtle: "#8A8FA3",
        seat: {
          ok: "#15803D",
          low: "#B45309",
          full: "#B42318",
        },
        // portal tokens: follow light and dark through the CSS variables in globals.css
        ink: "rgb(var(--ink) / <alpha-value>)",
        mut: "rgb(var(--mut) / <alpha-value>)",
        faint: "rgb(var(--faint) / <alpha-value>)",
        hair: "rgb(var(--line) / <alpha-value>)",
        hair2: "rgb(var(--line2) / <alpha-value>)",
        edge: "rgb(var(--edge) / <alpha-value>)",
        soft: "rgb(var(--soft) / <alpha-value>)",
        panel: "rgb(var(--card) / <alpha-value>)",
        canvas: "rgb(var(--bg) / <alpha-value>)",
        ind: {
          DEFAULT: "rgb(var(--ind) / <alpha-value>)",
          soft: "rgb(var(--ind-soft) / <alpha-value>)",
        },
        link: "rgb(var(--link) / <alpha-value>)",
        live: "rgb(var(--live) / <alpha-value>)",
        ok: "rgb(var(--ok) / <alpha-value>)",
        low: "rgb(var(--low) / <alpha-value>)",
        full: "rgb(var(--full) / <alpha-value>)",
      },
      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
      },
      letterSpacing: {
        tightest: "-0.045em",
        display: "-0.035em",
      },
      keyframes: {
        "fade-up": {
          from: { opacity: "0", transform: "translateY(14px)" },
          to: { opacity: "1", transform: "none" },
        },
        "fade-in": { from: { opacity: "0" } },
        pop: { from: { opacity: "0", transform: "scale(.96)" } },
        sheet: { from: { transform: "translateY(100%)" } },
        grow: { from: { transform: "scaleX(0)" } },
        "pulse-live": {
          "0%": { boxShadow: "0 0 0 0 rgba(255,102,0,.55)" },
          "100%": { boxShadow: "0 0 0 9px rgba(255,102,0,0)" },
        },
        shimmer: {
          from: { backgroundPosition: "-500px 0" },
          to: { backgroundPosition: "500px 0" },
        },
      },
      animation: {
        "fade-up": "fade-up .55s cubic-bezier(.2,.7,.2,1) both",
        "fade-in": "fade-in .25s ease both",
        pop: "pop .32s cubic-bezier(.2,.8,.2,1) both",
        sheet: "sheet .42s cubic-bezier(.2,.8,.2,1) both",
        grow: "grow 1s cubic-bezier(.2,.7,.2,1) .25s both",
        "pulse-live": "pulse-live 1.6s ease-out infinite",
      },
    },
  },
  plugins: [tailwindcssAnimate],
} satisfies Config;
