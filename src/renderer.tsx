import { jsxRenderer } from 'hono/jsx-renderer'

// Le Content-Type UTF-8 est defini sur les routes (c.header).
export const renderer = jsxRenderer(({ children }) => {
  return <>{children}</>
}, {
  docType: '<!DOCTYPE html>',
  stream: false
})
