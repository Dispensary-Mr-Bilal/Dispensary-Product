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
        sans: ['Inter', 'var(--font-inter)', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
        heading: ['Montserrat', 'var(--font-montserrat)', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
        montserrat: ['Montserrat', 'var(--font-montserrat)', 'sans-serif'],
        inter: ['Inter', 'var(--font-inter)', 'sans-serif'],
      },
      colors: {
        // Core 4-Color Healthcare Palette: Deep Navy, Teal, Fresh Green, White
        deepNavy: '#102746',
        darkNavy: '#0F1E36',
        primaryTeal: '#087F8C',
        tealAccent: '#076F7B',
        freshGreen: '#16C79A',
        freshGreenHover: '#13B088',
        surfaceWhite: '#FFFFFF',
        textNavy: '#102746',
        secondaryText: '#64748B',
        navy: {
          50: '#F8FAFC',
          100: '#F1F5F9',
          200: '#E2E8F0',
          700: '#1E3A63',
          800: '#102D50',
          900: '#102746',
          950: '#0A192F',
        },
        cyan: {
          400: '#087F8C',
          500: '#087F8C',
          600: '#076F7B',
        },
        brand: {
          50: '#F0FDFA',
          100: '#CCFBF1',
          500: '#087F8C',
          600: '#076F7B',
        },
      },
      boxShadow: {
        'card': '0 6px 25px rgba(16, 39, 70, 0.03)',
        'card-hover': '0 12px 30px rgba(8, 127, 140, 0.08)',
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
