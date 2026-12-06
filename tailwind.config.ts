import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        navy: {
          50: "#f3f6fb",
          100: "#e4eaf4",
          200: "#c9d6e8",
          300: "#9fb5d1",
          400: "#6e8db5",
          500: "#4d6f9b",
          600: "#3b5780",
          700: "#324768",
          800: "#2c3d56",
          900: "#0b1b33",
          950: "#071224",
        },
        brand: {
          50: "#ecfdf5",
          100: "#d1fae5",
          200: "#a7f3d0",
          300: "#6ee7b7",
          400: "#34d399",
          500: "#10b981",
          600: "#0e9f6e",
          700: "#047857",
          800: "#065f46",
          900: "#064e3b",
        },
      },
      fontFamily: {
        sans: [
          "ui-sans-serif",
          "system-ui",
          "-apple-system",
          "Segoe UI",
          "Roboto",
          "Helvetica Neue",
          "Arial",
          "sans-serif",
          "Noto Sans Bengali",
        ],
      },
      boxShadow: {
        card: "0 1px 2px 0 rgb(11 27 51 / 0.04), 0 1px 3px 0 rgb(11 27 51 / 0.06)",
        pop: "0 12px 32px -12px rgb(11 27 51 / 0.25)",
      },
      borderRadius: {
        xl: "0.875rem",
        "2xl": "1.125rem",
      },
    },
  },
  plugins: [],
};

export default config;
