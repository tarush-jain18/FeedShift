/** @type {import('tailwindcss').Config} */
export default {
  content: [
  "./index.html",
  "./*.{js,jsx}",
  "./src/**/*.{js,jsx}"
],
  theme: {
    extend: {
      colors: {
        // Using default slate for dark mode
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif']
      }
    }
  },
  plugins: []
}
