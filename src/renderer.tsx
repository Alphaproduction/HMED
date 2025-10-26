import { jsxRenderer } from 'hono/jsx-renderer'

// 🚨 v2.3.17: FIX CRITIQUE - Retourner seulement children sans wrapper HTML
// index.tsx fournit déjà <html><head><body> complets
export const renderer = jsxRenderer(({ children }) => {
  return <>{children}</>
})
