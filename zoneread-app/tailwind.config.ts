import type { Config } from "tailwindcss";
const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        navy: "#14263F", navylight: "#1E3A5F", navydeep: "#0E1B2E",
        gold: "#E8B93B", golddark: "#3D2E05",
        teal: "#1F9E94", tealdark: "#0E4C47",
        ink: "#1E2733", muted: "#5B6B7F", faint: "#627489",  // faint: AA on light (4.51:1); was #8595A8 @ 2.88:1
        safetext: "#198663", dangertext: "#C93B3B",  // AA text variants of safe/danger
        line: "#E3E9F1", card: "#FFFFFF", bg: "#F6F8FB",
        safe: "#1D9E75", warn: "#C77F1A", danger: "#D64545",
      },
      fontFamily: {
        sans: ["Archivo", "system-ui", "sans-serif"],
        display: ["Archivo", "Helvetica Neue", "Arial", "sans-serif"],
        read: ["Source Serif 4", "Georgia", "serif"],
        // Retired IBM Plex Mono in the Google-clean pass; same token so every
        // label/eyebrow restyles at once. Terminal type said "for engineers".
        mono: ["Archivo", "Helvetica Neue", "Arial", "sans-serif"],
      },
    },
  },
  plugins: [],
};
export default config;
