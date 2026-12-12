/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // Light neutrals: page -> white card, as in the SISMEPDA reference.
        ink: {
          950: "#F7F8FC",
          900: "#FFFFFF",
          800: "#FBFBFE",
          700: "#EFF1F7",
          600: "#E2E5EE",
        },
        // Primary accent (the `gold` key keeps its name so existing classes stay valid).
        gold: {
          300: "#A5AAEE",
          400: "#7378E0",
          500: "#5B60D6",
          600: "#464CB9",
        },
        slate: {
          50: "#171A2B",
          100: "#222639",
          200: "#333A4D",
          300: "#4A5163",
          400: "#6B7280",
          500: "#878D9E",
          600: "#A2A8B6",
          700: "#C7CCD7",
          800: "#E3E6EE",
          900: "#F1F3F8",
          950: "#F8F9FC",
        },
      },
      fontFamily: {
        display: ['"Plus Jakarta Sans"', "Segoe UI", "system-ui", "sans-serif"],
        sans: ['"Plus Jakarta Sans"', "Segoe UI", "system-ui", "sans-serif"],
      },
      boxShadow: {
        luxe: "0 1px 2px rgba(23,26,43,0.04), 0 18px 40px -30px rgba(23,26,43,0.28)",
        glow: "0 0 0 1px rgba(91,96,214,0.22), 0 14px 40px -20px rgba(91,96,214,0.35)",
      },
      keyframes: {
        fadeUp: {
          "0%": { opacity: "0", transform: "translateY(10px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        fadeIn: {
          "0%": { opacity: "0" },
          "100%": { opacity: "1" },
        },
        popIn: {
          "0%": { opacity: "0", transform: "scale(.97) translateY(6px)" },
          "100%": { opacity: "1", transform: "scale(1) translateY(0)" },
        },
        slideInRight: {
          "0%": { opacity: "0", transform: "translateX(14px)" },
          "100%": { opacity: "1", transform: "translateX(0)" },
        },
      },
      transitionTimingFunction: {
        smooth: "cubic-bezier(.22,.8,.24,1)",
      },
      animation: {
        fadeUp: "fadeUp .38s cubic-bezier(.22,.8,.24,1) both",
        fadeIn: "fadeIn .22s ease-out both",
        popIn: "popIn .26s cubic-bezier(.22,.8,.24,1) both",
        slideInRight: "slideInRight .3s cubic-bezier(.22,.8,.24,1) both",
      },
    },
  },
  plugins: [],
};
