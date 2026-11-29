/** @type {import('tailwindcss').Config} */
const color = token => `rgb(var(--theme-${token}-rgb) / <alpha-value>)`;

export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        navy: {
          950: color('background'),
          900: color('surface'),
          850: color('surface-elevated'),
          800: color('surface-raised'),
          700: color('border'),
          600: color('text-faint'),
          500: color('text-subtle'),
          400: color('text-muted'),
          300: color('text-tertiary'),
          200: color('text-secondary'),
          100: color('text-near-white'),
          50: color('text-bright'),
        },
        emerald: {
          500: color('positive'),
          600: color('positive-strong'),
          400: color('positive-soft'),
          300: color('positive-bright'),
          200: color('positive-light'),
          glow: 'rgb(var(--theme-positive-rgb) / 0.15)',
        },
        teal: {
          500: color('accent-primary'),
          600: color('accent-strong'),
          400: color('accent-soft'),
          300: color('accent-bright'),
          200: color('accent-light'),
          100: color('accent-pale'),
          glow: 'rgb(var(--theme-accent-primary-rgb) / 0.15)',
        },
        gold: {
          500: color('warning'),
          600: color('warning-strong'),
          400: color('warning-soft'),
          300: color('warning-light'),
          200: color('warning-bright'),
          100: color('warning-pale'),
          glow: 'rgb(var(--theme-warning-rgb) / 0.15)',
        },
        rose: {
          500: color('negative'),
          400: color('negative-soft'),
          300: color('negative-bright'),
          200: color('negative-pale'),
          100: color('negative-light'),
          glow: 'rgb(var(--theme-negative-rgb) / 0.15)',
        },
        amber: {
          200: color('warning-bright'),
          300: color('warning-light'),
          400: color('warning-soft'),
          500: color('warning'),
          600: color('warning-strong'),
        },
        white: color('text-primary'),
        slate: {
          50: color('text-bright'),
          100: color('text-secondary'),
          200: color('text-secondary'),
          300: color('text-tertiary'),
          400: color('text-muted'),
          500: color('text-subtle'),
          600: color('text-faint'),
          950: color('slate950'),
        },
      },
      fontFamily: {
        sans: ['Plus Jakarta Sans', 'Inter', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'monospace'],
      },
      boxShadow: {
        'glass-card': 'var(--theme-shadow-glass-card)',
        'glass-card-hover': 'var(--theme-shadow-glass-card-hover)',
        'subtle-teal': '0 0 20px rgb(var(--theme-accent-primary-rgb) / 0.12)',
        'subtle-emerald': '0 0 20px rgb(var(--theme-positive-rgb) / 0.12)',
        'subtle-gold': '0 0 20px rgb(var(--theme-warning-rgb) / 0.12)',
      },
      backdropBlur: {
        xs: '2px',
        md: '12px',
      }
    },
  },
  plugins: [],
}
