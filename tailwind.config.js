/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        surface: {
          950: '#090e1a',
          900: '#0f172a',
          800: '#172033',
          700: '#1f2b42',
          600: '#2a3a57',
        },
        brand: {
          400: '#60a5fa',
          500: '#3b82f6',
          600: '#2563eb',
        },
      },
      boxShadow: {
        floating: '0 12px 36px -8px rgba(0, 0, 0, 0.55), 0 0 0 1px rgba(148, 163, 184, 0.14)',
      },
    },
  },
  plugins: [],
};
