import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Added for Aditya: relative base so the static build works on any host or sub-path (GitHub Pages, Netlify, Vercel).
export default defineConfig({
  plugins: [react()],
  base: './',
  test: { environment: 'node' },
})
