/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        kronos: {
          bg: '#060912',
          panel: '#0b1120',
          border: '#1e293b',
          cyan: '#22d3ee',
          emerald: '#10b981',
          violet: '#a855f7',
          amber: '#f59e0b'
        }
      },
      fontFamily: {
        display: ['Orbitron', 'sans-serif'],
        sans: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'monospace']
      }
    }
  },
  plugins: []
};
