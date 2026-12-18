/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  corePlugins: {
    // 保留现有 styles.css 的样式，不让 Tailwind 的基础重置覆盖
    preflight: false,
  },
  theme: {
    extend: {},
  },
  plugins: [],
};
