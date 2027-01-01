/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        hearth: {
          rail: 'var(--bg-rail)',
          sidebar: 'var(--bg-sidebar)',
          stage: 'var(--bg-stage)',
          elevated: 'var(--bg-elevated)',
          hover: 'var(--bg-hover)',
          active: 'var(--bg-active)',
          input: 'var(--bg-input)',
          border: 'var(--border-subtle)',
          text: 'var(--text-primary)',
          muted: 'var(--text-muted)',
          faint: 'var(--text-faint)',
          accent: 'var(--accent)',
          accentHover: 'var(--accent-hover)',
          accentSoft: 'var(--accent-soft)',
          success: 'var(--status-online)',
          warning: 'var(--status-idle)',
          danger: 'var(--status-dnd)',
        },
      },
      fontFamily: {
        sans: [
          '-apple-system',
          'BlinkMacSystemFont',
          '"SF Pro Display"',
          '"SF Pro Text"',
          '"Helvetica Neue"',
          'Inter',
          'system-ui',
          'sans-serif',
        ],
        mono: [
          '"SF Mono"',
          'ui-monospace',
          'SFMono-Regular',
          'Menlo',
          'Monaco',
          'Consolas',
          'monospace',
        ],
      },
      boxShadow: {
        glow: '0 0 0 1px var(--accent-soft), 0 8px 24px rgba(0, 0, 0, 0.24)',
        apple: '0 22px 60px rgba(0, 0, 0, 0.38), 0 2px 10px rgba(0, 0, 0, 0.16)',
        speaking: '0 0 0 2.5px var(--status-online), 0 0 18px rgba(48, 209, 88, 0.42)',
      },
      keyframes: {
        'fade-in': {
          '0%': { opacity: '0', transform: 'translateY(6px) scale(0.985)' },
          '100%': { opacity: '1', transform: 'translateY(0) scale(1)' },
        },
        'gradient-flow': {
          '0%, 100%': { backgroundPosition: '0% 50%' },
          '50%': { backgroundPosition: '100% 50%' },
        },
      },
      animation: {
        'fade-in': 'fade-in 0.2s cubic-bezier(0.22, 1, 0.36, 1)',
        'gradient-flow': 'gradient-flow 7s ease infinite',
      },
    },
  },
  plugins: [],
};
