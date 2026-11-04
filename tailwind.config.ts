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
        apg: {
          50: "#f4f8ee",
          100: "#e6f0d8",
          200: "#cee1b5",
          400: "#8dbd59",
          500: "#7aaa48",
          600: "#5f8636",
          700: "#4a672d",
        },
        navy: "#0F1E2E",
        "navy-soft": "#1A2C40",
        graphite: "#2A3340",
        bg: "#FAFAF7",
        "bg-soft": "#F2F4F0",
        text: "#1A2332",
        "text-soft": "#4A5568",
        good: "#22c55e",
        attention: "#eab308",
        critical: "#ef4444",
      },
      boxShadow: {
        card: "0 1px 3px 0 rgb(0 0 0 / 0.04), 0 1px 2px -1px rgb(0 0 0 / 0.04)",
        apg: "0 4px 14px 0 rgb(122 170 72 / 0.15)",
      },
      transitionTimingFunction: {
        apg: "cubic-bezier(0.4, 0, 0.2, 1)",
      },
    },
  },
  plugins: [],
};
export default config;
