/** @type {import('tailwindcss').Config} */
export default {
  content: [
    './index.html',
    './src/renderer/src/**/*.{js,ts,jsx,tsx}'
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          bg: '#0f1412',
          panel: '#171d1a',
          panel2: '#1d2522',
          line: '#2a3531',
          text: '#e7efe9',
          muted: '#9aaca3',
          accent: '#2fb67a',
          accent2: '#1f8f5f',
          danger: '#fca5a5',
          dangerBg: '#5a2a2a'
        }
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif']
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
