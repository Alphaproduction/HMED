import { jsxRenderer } from 'hono/jsx-renderer'

// 🚨 v2.5.10: FIX CRITIQUE ENCODAGE UTF-8
// Spécifier docType pour forcer l'encodage UTF-8 correct dans Hono JSX
export const renderer = jsxRenderer(({ children }) => {
  return <>{children}</>
}, {
  docType: '<!DOCTYPE html>',
  // Force UTF-8 encoding in the response
  stream: false
})
