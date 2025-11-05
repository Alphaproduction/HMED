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
    minify: 'terser',
    terserOptions: {
      compress: {
        drop_console: false, // Garder les logs en production pour debug
        drop_debugger: true,
        pure_funcs: ['console.debug'] // Supprimer uniquement console.debug
      }
    },
    rollupOptions: {
      output: {
        // Code splitting manuel pour optimiser le cache
        manualChunks(id) {
          // Vendor chunk pour les dépendances externes (stable)
          if (id.includes('node_modules')) {
            if (id.includes('chart.js')) {
              return 'chart-vendor'
            }
            if (id.includes('html2pdf')) {
              return 'pdf-vendor'
            }
            return 'vendor'
          }
          
          // Features chunk (lazy loaded)
          if (id.includes('/features/')) {
            if (id.includes('cosmetic-ai-chat')) return 'feature-ai-chat'
            if (id.includes('aic-report')) return 'feature-aic-report'
            if (id.includes('production-chart')) return 'feature-chart'
            return 'features'
          }
          
          // Modules chunk (calculs partagés)
          if (id.includes('/modules/')) {
            return 'modules'
          }
          
          // Utils chunk (utilitaires partagés)
          if (id.includes('/utils/')) {
            return 'utils'
          }
          
          // UI components chunk
          if (id.includes('/ui/')) {
            return 'ui-components'
          }
          
          // Core chunk (logique métier centrale)
          if (id.includes('/core/')) {
            return 'core'
          }
        }
      }
    },
    chunkSizeWarningLimit: 1000, // Warning si chunk > 1MB
    reportCompressedSize: true // Reporter taille compressée
  },
  server: {
    port: 5173,
    host: '0.0.0.0'
  }
})
