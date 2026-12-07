import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Added for Aditya: relative base so the static build works on any host or sub-path (GitHub Pages, Netlify, Vercel).
export default defineConfig({
  plugins: [react()],
  base: './',
  // Aditya: the chart library gets its own long-cached file, so changing app code doesn't make visitors download it again
  build: { rollupOptions: { output: { manualChunks: (id) => (/node_modules\/recharts\//.test(id) ? 'recharts' : /node_modules\/(d3-|victory-vendor|@reduxjs|immer|reselect|redux|react-redux|decimal\.js|es-toolkit|eventemitter3)/.test(id) ? 'recharts-deps' : undefined) } } },
  test: { environment: 'node', include: ['src/**/*.test.js'] }, // Aditya: e2e/ holds Playwright tests, run with npm run test:e2e
})
