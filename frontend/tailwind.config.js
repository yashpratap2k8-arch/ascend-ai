/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        ascend: {
          bg: "#080D1A",
          surface: "#10182B",
          card: "#141F35",
          border: "#1E2D4A",
          indigo: "#6366F1",
          sky: "#38BDF8",
          violet: "#A78BFA",
          text: "#F8FAFC",
          muted: "#94A3B8",
          success: "#22C55E",
        },
        navy: {
          950: "#080D1A",
          900: "#10182B",
          800: "#141F35",
          700: "#1E2D4A",
        },
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "-apple-system", "Segoe UI", "Roboto", "sans-serif"],
        display: ["Space Grotesk", "Manrope", "Inter", "sans-serif"],
        manrope: ["Manrope", "Inter", "sans-serif"],
        serif: ["Georgia", "Cambria", "Times New Roman", "serif"],
      },
    },
  },
  plugins: [],
};
