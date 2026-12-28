/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./ui.mjs', './shell.mjs', './app/**/*.{js,jsx}'],
  prefix: 'tw-',
  corePlugins: { preflight: false },
  theme: { extend: { colors: { ink: '#102640', brass: '#b99850', ivory: '#f8f5ee' } } },
  plugins: []
}
