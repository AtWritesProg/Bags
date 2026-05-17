/** @type {import('tailwindcss').Config} */
export default {
  content: ['./src/**/*.{ts,tsx,html}'],
  theme: {
    extend: {
      colors: {
        bags: {
          purple: '#7c3aed',
          green: '#10b981',
          dark: '#0a0a0a',
          card: '#111111',
          border: '#1f1f1f',
        },
      },
      keyframes: {
        'pill-pulse': {
          '0%, 100%': { boxShadow: '0 0 0 0 rgba(124, 58, 237, 0.4)' },
          '50%': { boxShadow: '0 0 0 8px rgba(124, 58, 237, 0)' },
        },
        'slide-in': {
          from: { transform: 'translateX(100%)' },
          to: { transform: 'translateX(0)' },
        },
      },
      animation: {
        'pill-pulse': 'pill-pulse 2s ease-in-out infinite',
        'slide-in': 'slide-in 0.25s cubic-bezier(0.16,1,0.3,1)',
      },
    },
  },
  plugins: [],
}
