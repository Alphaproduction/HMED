import { jsxRenderer } from 'hono/jsx-renderer'

// 🚨 v4.0.2: FIX CRITIQUE ENCODAGE UTF-8
// Utiliser jsxRenderer avec docType et headers explicites pour forcer UTF-8
export const renderer = jsxRenderer(({ children }) => {
  return <>{children}</>
}, {
  docType: '<!DOCTYPE html>',
  // Force UTF-8 encoding in the response
  stream: false,
  // 🐛 FIX: Headers explicites pour UTF-8
  headers: {
    'Content-Type': 'text/html; charset=UTF-8'
  }
})
