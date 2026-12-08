import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        // Marca Sindico Pro (D5 — paleta simples e minimalista):
        // neutros + UM único acento contido, azul-marinho #16375E.
        // Troca centralizada aqui; ver src/lib/brand.ts.
        brand: {
          50: "#eef2f7",
          100: "#dbe4ee",
          200: "#b9c9dc",
          300: "#8fa6c2",
          400: "#5b7ba3",
          500: "#1e4a7a",
          600: "#16375e",
          700: "#122c4b",
          800: "#0e233d",
          900: "#0a1a2e",
        },
        navy: "#0F1E2E",
        "navy-soft": "#1A2C40",
        graphite: "#2A3340",
        bg: "#FAFAF7",
        "bg-soft": "#F2F4F0",
        text: "#1A2332",
        "text-soft": "#4A5568",
        "text-muted": "#94A3B8",
        good: "#22c55e",
        attention: "#eab308",
        critical: "#ef4444",
      },
      boxShadow: {
        card: "0 1px 3px 0 rgb(0 0 0 / 0.04), 0 1px 2px -1px rgb(0 0 0 / 0.04)",
        brand: "0 4px 14px 0 rgb(22 55 94 / 0.15)",
      },
      transitionTimingFunction: {
        brand: "cubic-bezier(0.4, 0, 0.2, 1)",
      },
    },
  },
  plugins: [],
};
export default config;
