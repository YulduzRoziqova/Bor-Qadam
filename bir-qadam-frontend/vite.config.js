import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// base './' — сборку можно открыть с любого статического хостинга (GitHub Pages, Netlify, папка на диске через сервер)
export default defineConfig({
  base: './',
  plugins: [react()],
  build: { target: 'es2022' },
  optimizeDeps: { esbuildOptions: { target: 'es2022' } },
})
