import { Hono } from 'hono'

type Bindings = { DB: D1Database }
type Variables = { session: D1DatabaseSession }

export const justificationRoutes = new Hono<{ Bindings: Bindings; Variables: Variables }>()

// Note: Routes justification à extraire de index.tsx
// TODO: Migrer POST, GET, DELETE /api/downtime-justifications
