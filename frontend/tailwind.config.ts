import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: ["class"],
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ["'Inter'", "system-ui", "Arial", "sans-serif"],
        display: ["'Plus Jakarta Sans'", "'Inter'", "system-ui", "Arial", "sans-serif"],
      },
      colors: {
        brand: {
          primary: {
            50: "#EEF2F7",
            100: "#D5E0EC",
            200: "#ADC1D9",
            300: "#7E9EC1",
            400: "#4F78A4",
            500: "#2C527C",
            600: "#1D3B5E",
            700: "#142B45",
            800: "#0F2136",
            900: "#0A1727",
            950: "#060E18",
            DEFAULT: "#142B45",
          },
          dark: "#0F2136",
          accent: {
            50: "#FBF8F0",
            100: "#F5EDD9",
            200: "#E8D5A5",
            300: "#DFC484",
            400: "#D6B46A",
            500: "#C49E4F",
            600: "#A9853F",
            700: "#88692F",
            800: "#674F24",
            900: "#48371A",
            DEFAULT: "#D6B46A",
          },
          secondary: {
            50: "#EDF6F2",
            100: "#D1EAE0",
            200: "#A5D4C1",
            300: "#72B89D",
            400: "#419677",
            500: "#257559",
            600: "#1C5E47",
            700: "#174D3A",
            800: "#113B2C",
            900: "#0B291E",
            DEFAULT: "#174D3A",
          },
          background: "#F4F1E8",
          text: "#292D32",
          highlight: "#E8D5A5",
          "gold-dark": "#A9853F",

          navy: "#142B45",
          forest: "#174D3A",
          emerald: "#1CA45D",
          cream: "#F4F1E8",
          charcoal: "#292D32",
          gold: "#D6B46A",
          "gold-light": "#E8D5A5",
          "gold-deep": "#A9853F",
        },
        semantic: {
          success: "#1CA45D",
          warning: "#C49E4F",
          error: "#C93B3B",
          info: "#2563A6",
        },
        surface: {
          DEFAULT: "var(--surface)",
          white: "#FFFFFF",
          sage: "#EAEDE5",
          elevated: "var(--surface-elevated)",
          subtle: "var(--surface-subtle)",
        },
        neutral: {
          border: "#E5E7EB",
          muted: "#6B7280",
        },
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        primary: {
          DEFAULT: "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))",
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))",
        },
        accent: {
          DEFAULT: "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))",
        },
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        border: "hsl(var(--border))",
      },
      spacing: {
        1: "4px",
        2: "8px",
        3: "12px",
        4: "16px",
        6: "24px",
        8: "32px",
        10: "40px",
        12: "48px",
        16: "64px",
        20: "80px",
        24: "96px",
      },
      borderRadius: {
        xs: "6px",
        sm: "8px",
        md: "10px",
        lg: "12px",
        xl: "16px",
        "2xl": "20px",
      },
      backgroundImage: {
        "gold-gradient": "linear-gradient(135deg, #D6B46A 0%, #E8D5A5 50%, #A9853F 100%)",
        "navy-gradient": "linear-gradient(135deg, #142B45 0%, #0F2136 100%)",
        "hero-mesh":
          "radial-gradient(ellipse 80% 60% at 50% -10%, rgba(214,180,106,0.14) 0%, transparent 60%), radial-gradient(ellipse 60% 40% at 85% 65%, rgba(23,77,58,0.22) 0%, transparent 55%)",
      },
      animation: {
        "fade-up": "fade-up 0.55s cubic-bezier(0.22, 1, 0.36, 1) both",
        "gold-shimmer": "gold-shimmer 4s linear infinite",
      },
      keyframes: {
        "fade-up": {
          from: { opacity: "0", transform: "translateY(20px)" },
          to: { opacity: "1", transform: "translateY(0)" },
        },
        "gold-shimmer": {
          "0%": { backgroundPosition: "-200% center" },
          "100%": { backgroundPosition: "200% center" },
        },
      },
    },
  },
  plugins: [],
};
export default config;
