import build from '@hono/vite-build/cloudflare-pages'
import devServer from '@hono/vite-dev-server'
import adapter from '@hono/vite-dev-server/cloudflare'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [
    build(),
    devServer({
      adapter,
      entry: 'src/index.tsx'
    })
  ],
  build: {
    outDir: 'dist',
    minify: 'esbuild', // 🚀 BEAUCOUP plus rapide que terser
    // terserOptions removed - esbuild n'en a pas besoin
    chunkSizeWarningLimit: 1000,
    reportCompressedSize: false // 🚀 Désactiver le calcul de taille compressée (gagne du temps)
  },
  server: {
    port: 5173,
    host: '0.0.0.0'
  }
})
