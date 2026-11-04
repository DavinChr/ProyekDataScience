export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      // ─── Brand Colors (hex values preserved exactly) ──────────────────
      colors: {
        'navy-dark':   '#071E49',
        'navy-light':  '#1A3A5C',
        'bgn-green':   '#92D05D',
        'bgn-gold':    '#D1B06C',
        'gold-accent': '#D1B06C',
        'bgn-pastel':  '#B5E0EA',
        'light-grey':  '#E5E7EB',
      },

      // ─── Typography: Plus Jakarta Sans + Inter (Authoritative & Professional) ─
      fontFamily: {
        'sans': ['Plus Jakarta Sans', 'Inter', 'system-ui', '-apple-system', 'sans-serif'],
        'jakarta': ['Plus Jakarta Sans', 'Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },

      // ─── Border Radius ────────────────────────────────────────────────
      borderRadius: {
        'pill': '9999px',
        'card': '32px',
      },

      // ─── Transitions ──────────────────────────────────────────────────
      transitionDuration: {
        'instant': '300ms',
        'fast':    '500ms',
      },
    },
  },
  plugins: [],
}
