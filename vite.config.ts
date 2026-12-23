import build from '@hono/vite-build/cloudflare-pages'
import devServer from '@hono/vite-dev-server'
import adapter from '@hono/vite-dev-server/cloudflare'
import { defineConfig } from 'vite'
import { readFileSync } from 'node:fs'

const packageVersion = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')).version

export default defineConfig({
  define: {
    __APP_VERSION__: JSON.stringify(packageVersion),
  },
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
