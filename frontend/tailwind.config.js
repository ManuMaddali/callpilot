/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./pages/**/*.{js,ts,jsx,tsx}",
    "./components/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        bg: "var(--bg)",
        surface: "var(--surface)",
        "surface-alt": "var(--surface-alt)",
        border: "var(--border)",
        text: "var(--text)",
        muted: "var(--muted)",
        accent: "var(--accent)",
        "accent-soft": "var(--accent-soft)",
        "accent-strong": "var(--accent-strong)",
        danger: "var(--danger)",
        success: "var(--success)",
        warning: "var(--warning)",
        info: "var(--info)",
      },
      borderRadius: {
        lg: "0.75rem",
        xl: "1.1rem",
        "2xl": "1.5rem",
        "3xl": "2rem",
        pill: "999px",
      },
      boxShadow: {
        soft: "0 18px 45px rgba(15, 23, 42, 0.35)",
        "soft-lg": "0 24px 70px rgba(15, 23, 42, 0.5)",
        inset: "inset 0 1px 0 rgba(255,255,255,0.05)",
      },
      fontSize: {
        xs: ["0.75rem", { lineHeight: "1.1rem" }],
        sm: ["0.875rem", { lineHeight: "1.3rem" }],
        base: ["1rem", { lineHeight: "1.5rem" }],
        lg: ["1.125rem", { lineHeight: "1.6rem" }],
        xl: ["1.25rem", { lineHeight: "1.7rem" }],
        "2xl": ["1.5rem", { lineHeight: "1.8rem" }],
        "3xl": ["1.875rem", { lineHeight: "2rem" }],
      },
    },
  },
  plugins: [],
};


