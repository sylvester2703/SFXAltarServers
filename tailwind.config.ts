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
        ivory: "#FAF8F2",
        parchment: "#F3EFE4",
        burgundy: {
          DEFAULT: "#641E29",
          dark: "#4A151E",
          light: "#7E2B38",
          muted: "#F5EBEC",
        },
        gold: {
          DEFAULT: "#B49A60",
          dark: "#8D7642",
          light: "#D5C49B",
          muted: "#F7F3E9",
        },
        charcoal: "#252525",
        warmgrey: {
          DEFAULT: "#76736E",
          light: "#A5A19A",
          border: "#E2DDD2",
        },
      },
      fontFamily: {
        serif: ["var(--font-serif)", "Cormorant Garamond", "Georgia", "serif"],
        sans: ["var(--font-sans)", "Source Sans 3", "system-ui", "sans-serif"],
      },
    },
  },
  plugins: [],
};

export default config;
