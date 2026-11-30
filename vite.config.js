import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  root: 'client',
  base: '/2k4n/',
  plugins: [react()],
  resolve: {
    alias: {
      // Browser-safe shared game modules only (text, profanity, questions, errors).
      '@game': fileURLToPath(new URL('./server/game', import.meta.url)),
    },
  },
  build: {
    outDir: '../dist',
    emptyOutDir: true,
    // CSP has no font-src data: — never inline fonts/assets as data URIs.
    assetsInlineLimit: 0,
  },
  server: {
    proxy: {
      '/2k4n/socket.io': { target: 'http://localhost:4300', ws: true },
    },
  },
})
