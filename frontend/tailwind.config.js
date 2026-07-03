/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        navy: {
          950: '#070a13',
          900: '#0a0e1a',
          850: '#0f1526',
          800: '#121829',
          700: '#1a2238',
          600: '#25304d',
          500: '#34436c',
        },
        gold: {
          50: '#fefdf0',
          100: '#fdfbe0',
          200: '#fbf7b3',
          300: '#f8f07c',
          400: '#f4e444',
          500: '#eab308', // primary accent gold
          600: '#ca8a04',
          700: '#a16207',
          800: '#854d0e',
          900: '#713f12',
          950: '#422006',
        }
      },
      boxShadow: {
        'glass': '0 8px 32px 0 rgba(0, 0, 0, 0.37)',
        'glass-glow': '0 8px 32px 0 rgba(234, 179, 8, 0.15)',
        'gold-glow': '0 0 15px rgba(234, 179, 8, 0.35)',
      },
      fontFamily: {
        sans: ['Outfit', 'Inter', 'sans-serif'],
      },
      backdropBlur: {
        xs: '2px',
      }
    },
  },
  plugins: [],
}
