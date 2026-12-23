/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          950: '#070d1a',
          900: '#0b1426',
          800: '#111e38',
          700: '#192a4d',
          600: '#243a66',
        },
        brand: {
          50: '#eef4ff',
          100: '#dce7ff',
          200: '#bfd4ff',
          300: '#92b6ff',
          400: '#5e8eff',
          500: '#3568f5',
          600: '#224be8',
          700: '#1b39cf',
          800: '#1c30a8',
          900: '#1d2d84',
        },
      },
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
      boxShadow: {
        card: '0 1px 3px 0 rgba(15, 23, 42, 0.06), 0 1px 2px -1px rgba(15, 23, 42, 0.04)',
        'card-hover': '0 4px 12px -2px rgba(15, 23, 42, 0.08), 0 2px 6px -2px rgba(15, 23, 42, 0.04)',
      },
    },
  },
  plugins: [],
};
