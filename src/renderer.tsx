import { jsxRenderer } from 'hono/jsx-renderer'

// 🚨 v3.3.2: FIX CRITIQUE ENCODAGE UTF-8
// Utiliser jsxRenderer avec docType et stream: false pour forcer UTF-8
export const renderer = jsxRenderer(({ children }) => {
  return <>{children}</>
}, {
  docType: '<!DOCTYPE html>',
  // Force UTF-8 encoding in the response
  stream: false
})
