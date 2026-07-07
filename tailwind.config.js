export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        'navy-dark': '#071E49',
        'navy-light': '#1A3A5C',
        'light-grey': '#E5E7EB',
        'bgn-green': '#92D05D',
        'bgn-pastel': '#B5E0EA',
      },
      fontFamily: {
        'poppins': ['Poppins', 'sans-serif'],
        'playfair': ['"Playfair Display"', 'serif'],
        'raleway': ['Raleway', 'sans-serif'],
      }
    }
  },
  plugins: [],
}