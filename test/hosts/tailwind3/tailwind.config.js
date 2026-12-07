import tailwindForms from '@tailwindcss/forms'

// What the README asks a Tailwind 3 host to configure: scan the library's
// dist/, add @tailwindcss/forms, and provide the primary palette. The font
// sizes match this repository's tailwind.config.js.
/** @type {import('tailwindcss').Config} */
export default {
  content: {
    // paths relative to this file, wherever the server is started from
    relative: true,
    files: ['./index.html', './src/**/*', '../../../dist/**/*.js'],
  },
  theme: {
    fontSize: {
      xs: '0.75rem',
      sm: '0.875rem',
      base: '1rem',
      lg: '1.125rem',
      xl: '1.25rem',
      '2xl': '1.5rem',
      '3xl': '1.875rem',
      '4xl': '2.25rem',
      '5xl': '3rem',
      '6xl': '4rem',
    },
    extend: {
      colors: {
        primary: {
          50: '#eff6ff',
          100: '#ebf8ff',
          200: '#bee3f8',
          300: '#90cdf4',
          400: '#63b3ed',
          500: '#4299e1',
          600: '#3182ce',
          700: '#2b6cb0',
          800: '#2c5282',
          900: '#2a4365',
        },
      },
    },
  },
  plugins: [tailwindForms],
}
