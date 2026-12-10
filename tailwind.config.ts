import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        // Tipografia Parecer: títulos em Newsreader Semibold (serifa
        // editorial), texto de trabalho em Nunito Sans. Ver
        // src/app/layout.tsx (next/font) e src/lib/brand.ts.
        display: ["var(--font-newsreader)", "Georgia", "serif"],
        sans: [
          "var(--font-nunito)",
          "Inter",
          "system-ui",
          "sans-serif",
        ],
      },
      colors: {
        // Marca Parecer — paleta petróleo-ardósia (proposta aprovada):
        // estrutural #24333D, grafite #141F26, creme #F6F2E9,
        // sálvia SÓ como acento (pedrinhas, selo de feito).
        // Troca centralizada aqui; ver src/lib/brand.ts.
        brand: {
          50: "#eef3f1",
          100: "#d8e3df",
          200: "#aec3bc",
          300: "#7fa094",
          400: "#3d5a5c",
          500: "#24333d",
          600: "#1d292f",
          700: "#182229",
          800: "#121a20",
          900: "#0d1418",
        },
        navy: "#141F26",
        "navy-soft": "#24333D",
        graphite: "#141F26",
        ink: "#2C332A",
        bg: "#F6F2E9",
        "bg-soft": "#EDE6D3",
        text: "#2C332A",
        "text-soft": "#5C6656",
        "text-muted": "#969B8A",
        good: "#7D9B76",
        attention: "#C07F57",
        critical: "#B4432F",
        // Acentos da paleta Parecer (uso fechado — ver proposta).
        sage: { DEFAULT: "#7D9B76", soft: "#DDE7D4" },
        moss: { DEFAULT: "#47603F", soft: "#E4E9DD" },
        clay: { DEFAULT: "#C07F57", soft: "#F5E6D8" },
        gold: { DEFAULT: "#C9A45C", soft: "#F5EDD3" },
        sand: "#E7DCC3",
      },
      boxShadow: {
        card: "0 1px 3px 0 rgb(0 0 0 / 0.04), 0 1px 2px -1px rgb(0 0 0 / 0.04)",
        brand: "0 4px 14px 0 rgb(36 51 61 / 0.16)",
      },
      transitionTimingFunction: {
        brand: "cubic-bezier(0.4, 0, 0.2, 1)",
      },
    },
  },
  plugins: [],
};
export default config;
