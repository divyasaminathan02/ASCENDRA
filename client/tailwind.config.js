/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        serif: ['"Playfair Display"', 'Georgia', 'Cambria', 'serif'],
        sans: ['Manrope', 'Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
      colors: {
        obsidian: '#171613',
        espresso: '#211D19',
        charcoal: '#302B25',
        champagne: '#D5C4A1',
        ivory: '#E9E1D3',
        bronze: '#82715D',
        brand: {
          50: '#FAF6EE',
          100: '#F1E9D8',
          200: '#E5D8BE',
          300: '#D5C4A1',
          400: '#BCA379',
          500: '#9F865D',
          600: '#82715D',
          700: '#5F5141',
          800: '#302B25',
          900: '#211D19',
        },
        amber: {
          300: '#E9E1D3',
          400: '#D5C4A1',
          500: '#C4A877',
          600: '#82715D',
        },
      },
      borderRadius: {
        '2xl': '1rem',
        '3xl': '1.5rem',
      },
      boxShadow: {
        glass: '0 12px 36px rgba(23, 22, 19, 0.14)',
        'glass-dark': '0 18px 48px rgba(10, 9, 8, 0.55)',
      },
    },
  },
  plugins: [],
};
