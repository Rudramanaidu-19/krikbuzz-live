
/** @type {import('tailwindcss').Config} */

export default {
  content: [
    "./index.html",
    "./src/**/*.{js,jsx,ts,tsx}",
  ],

  theme: {
    extend: {
      colors: {
        midnight: "#080B16",
        navy: "#101629",
        panel: "#151C32",
        violet: "#8B5CF6",
        electric: "#6366F1",
        cyan: "#22D3EE",
      },

      fontFamily: {
        sans: ["Inter", "sans-serif"],
      },

      boxShadow: {
        glow: "0 0 35px rgba(139, 92, 246, 0.18)",
        "glow-cyan": "0 0 30px rgba(34, 211, 238, 0.15)",
      },

      backgroundImage: {
        "brand-gradient":
          "linear-gradient(135deg, #8B5CF6 0%, #6366F1 50%, #22D3EE 100%)",
      },

      animation: {
        "fade-in": "fadeIn 0.5s ease-out",
        float: "float 4s ease-in-out infinite",
      },

      keyframes: {
        fadeIn: {
          "0%": { opacity: "0", transform: "translateY(10px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        float: {
          "0%, 100%": { transform: "translateY(0)" },
          "50%": { transform: "translateY(-8px)" },
        },
      },
    },
  },

  plugins: [],
};
