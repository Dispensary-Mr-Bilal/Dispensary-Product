/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: 'class',
  content: [
    "./src/pages/**/*.{js,jsx}",
    "./src/components/**/*.{js,jsx}",
    "./src/app/**/*.{js,jsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['var(--font-inter)', 'Inter', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
      colors: {
        // Exact Reference Color Palette
        deepNavy: '#102D50',
        darkNavy: '#102746',
        primaryTeal: '#08C5CF',
        brightCyan: '#13C9DC',
        aqua: '#55DDE5',
        lightCyan: '#E4F9FC',
        softBlue: '#EAF3FF',
        lightBg: '#F3F7FF',
        purpleAccent: '#A879FF',
        greenAccent: '#16C79A',
        textNavy: '#10234F',
        secondaryText: '#657A9D',
        navy: {
          50: '#F0F4F8',
          100: '#D9E2EC',
          200: '#BCCCDC',
          700: '#1E3A63',
          800: '#102D50',
          900: '#102746',
          950: '#071629',
        },
        cyan: {
          400: '#55DDE5',
          500: '#13C9DC',
          600: '#08C5CF',
        },
        brand: {
          50: '#E4F9FC',
          100: '#D2F4F7',
          500: '#08C5CF',
          600: '#13C9DC',
        },
      },
      boxShadow: {
        'card': '0 6px 25px rgba(16, 39, 70, 0.03)',
        'card-hover': '0 12px 30px rgba(8, 197, 207, 0.08)',
        'glow-teal': '0 0 20px rgba(8, 197, 207, 0.45)',
        'modal': '0 24px 64px -12px rgba(16, 39, 70, 0.35)',
      },
      borderRadius: {
        '2xl': '1rem',
        '3xl': '1.5rem',
      }
    },
  },
  plugins: [],
}
