import type { Config } from "tailwindcss";
const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontSize: {
        // ONE type scale. Every size in the app comes from here.
        // Tuned to this product's density. Do not add half-steps: 22 hand-picked
        // pixel values is what made the UI read as assembled rather than designed.
        "2xs": ["11px", { lineHeight: "1.45" }], // micro: legal, timestamps, chips
        xs: ["12.5px", { lineHeight: "1.5" }], // meta, captions, helper text
        sm: ["13.5px", { lineHeight: "1.55" }], // secondary body (most common)
        base: ["15px", { lineHeight: "1.6" }], // body
        lg: ["17px", { lineHeight: "1.5" }], // lead paragraph, small heading
        xl: ["20px", { lineHeight: "1.35" }], // card / panel heading
        "2xl": ["25px", { lineHeight: "1.25" }], // section heading
        "3xl": ["31px", { lineHeight: "1.18" }], // page heading
        "4xl": ["38px", { lineHeight: "1.12" }], // hero
        "5xl": ["48px", { lineHeight: "1.05" }], // display
      },
      colors: {
        navy: "#14263F",
        navylight: "#1E3A5F",
        navydeep: "#0E1B2E",
        gold: "#E8B93B",
        golddark: "#3D2E05",
        teal: "#1F9E94",
        tealdark: "#0E4C47",
        ink: "#1E2733",
        muted: "#5B6B7F",
        faint: "#627489", // faint: AA on light (4.51:1); was #8595A8 @ 2.88:1
        safetext: "#198663",
        dangertext: "#C93B3B", // AA text variants of safe/danger
        line: "#E3E9F1",
        card: "#FFFFFF",
        bg: "#F6F8FB",
        safe: "#1D9E75",
        warn: "#C77F1A",
        danger: "#D64545",
      },
      fontFamily: {
        sans: ["Archivo", "system-ui", "sans-serif"],
        display: ["Archivo", "Helvetica Neue", "Arial", "sans-serif"],
        read: ["Source Serif 4", "Georgia", "serif"],
        // Retired IBM Plex Mono in the Google-clean pass; same token so every
        // label/eyebrow restyles at once. Terminal type said "for engineers".
        // Reserved for eyebrows, labels, and contract text. At small sizes with
        // letter-spacing this reads institutional (legal documents, forms), not
        // terminal. Never body copy. Matches the one-pager so brand assets agree.
        mono: ["IBM Plex Mono", "ui-monospace", "SFMono-Regular", "monospace"],
      },
      // These half-steps are used throughout the app (px-4.5, p-5.5, p-6.5, mb-8.5,
      // …). Tailwind only ships fractional spacing up to 3.5, so without these the
      // classes silently produced ZERO padding, the cause of text touching borders.
      spacing: {
        "4.5": "1.125rem",
        "5.5": "1.375rem",
        "6.5": "1.625rem",
        "7.5": "1.875rem",
        "8.5": "2.125rem",
        "9.5": "2.375rem",
        "10.5": "2.625rem",
        "11.5": "2.875rem",
        // Non-standard whole steps Tailwind's default scale skips, also no-ops without this.
        "15": "3.75rem",
        "18": "4.5rem",
        "26": "6.5rem",
      },
    },
  },
  plugins: [],
};
export default config;
