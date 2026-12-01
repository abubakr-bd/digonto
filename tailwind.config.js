/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './web/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          950: '#080D19',
          900: '#0A1020',
          850: '#0D1424',
          800: '#101a2c',
          700: '#121D30',
          600: '#16233a',
          500: '#1b2b45',
        },
        line: {
          DEFAULT: '#243248',
          soft: '#1b2739',
          strong: '#31435f',
        },
        ink: {
          DEFAULT: '#F1F5F9',
          dim: '#cbd5e1',
          muted: '#94A3B8',
          faint: '#64748b',
        },
        accent: {
          DEFAULT: '#22D3EE',
          light: '#67E8F9',
          deep: '#0e7490',
        },
        ok: '#34D399',
        warn: '#FBBF24',
        danger: '#FB7185',
      },
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
        mono: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'Consolas', 'monospace'],
      },
      fontSize: {
        '2xs': ['0.6875rem', { lineHeight: '1rem', letterSpacing: '0.04em' }],
      },
      boxShadow: {
        panel: '0 1px 0 0 rgba(255,255,255,0.03) inset, 0 20px 40px -24px rgba(0,0,0,0.8)',
        pop: '0 24px 60px -20px rgba(2,6,23,0.9)',
        glow: '0 0 0 1px rgba(34,211,238,0.25), 0 8px 30px -12px rgba(34,211,238,0.35)',
      },
      keyframes: {
        'fade-up': { from: { opacity: 0, transform: 'translateY(6px)' }, to: { opacity: 1, transform: 'none' } },
        'fade-in': { from: { opacity: 0 }, to: { opacity: 1 } },
        shimmer: { '0%': { backgroundPosition: '-400px 0' }, '100%': { backgroundPosition: '400px 0' } },
        'slide-in': { from: { opacity: 0, transform: 'translateX(12px)' }, to: { opacity: 1, transform: 'none' } },
      },
      animation: {
        'fade-up': 'fade-up 220ms cubic-bezier(0.2,0.7,0.3,1) both',
        'fade-in': 'fade-in 180ms ease-out both',
        shimmer: 'shimmer 1.6s linear infinite',
        'slide-in': 'slide-in 200ms cubic-bezier(0.2,0.7,0.3,1) both',
      },
    },
  },
  plugins: [],
};
