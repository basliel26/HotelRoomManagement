/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: [
    './index.html',
    './src/renderer/src/**/*.{js,ts,jsx,tsx}'
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          bg: 'rgb(var(--brand-bg) / <alpha-value>)',
          panel: 'rgb(var(--brand-panel) / <alpha-value>)',
          panel2: 'rgb(var(--brand-panel2) / <alpha-value>)',
          line: 'rgb(var(--brand-line) / <alpha-value>)',
          text: 'rgb(var(--brand-text) / <alpha-value>)',
          muted: 'rgb(var(--brand-muted) / <alpha-value>)',
          accent: 'rgb(var(--brand-accent) / <alpha-value>)',
          accent2: 'rgb(var(--brand-accent2) / <alpha-value>)',
          secondary: 'rgb(var(--brand-secondary) / <alpha-value>)',
          danger: 'rgb(var(--brand-danger) / <alpha-value>)',
          dangerBg: 'rgb(var(--brand-danger-bg) / <alpha-value>)',
          dark: 'rgb(var(--brand-dark) / <alpha-value>)',
          dark2: 'rgb(var(--brand-dark2) / <alpha-value>)'
        }
      },
      fontFamily: {
        sans: ['Montserrat', 'system-ui', 'sans-serif']
      },
      borderRadius: {
        card: '12px',
        input: '8px',
        button: '8px'
      }
    }
  },
  plugins: []
}
