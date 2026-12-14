import type { Config } from "tailwindcss";

export default {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        bg: "#09090B",
        surface: { DEFAULT: "#111114", 2: "#17171B", 3: "#1E1E23" },
        line: { DEFAULT: "#25252B", strong: "#33333B" },
        ink: { DEFAULT: "#EDEDF0", muted: "#9A9AA5", faint: "#64646E" },
        ember: { DEFAULT: "#FF5C35", hover: "#FF7452", soft: "rgba(255,92,53,0.12)" },
        ok: "#3DD68C",
        warn: "#F5B83D",
        bad: "#F0505A",
      },
      fontFamily: {
        sans: ["'Inter Variable'", "system-ui", "sans-serif"],
        display: ["'Space Grotesk Variable'", "'Inter Variable'", "sans-serif"],
        mono: ["ui-monospace", "SFMono-Regular", "Menlo", "monospace"],
      },
      borderRadius: { xl: "14px" },
      keyframes: {
        "fade-up": { from: { opacity: "0", transform: "translateY(6px)" }, to: { opacity: "1", transform: "none" } },
      },
      animation: { "fade-up": "fade-up .28s cubic-bezier(.2,.7,.2,1) both" },
    },
  },
  plugins: [],
} satisfies Config;
