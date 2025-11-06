import { Hono } from 'hono'

type Bindings = { DB: D1Database }
type Variables = { session: D1DatabaseSession }

export const historyRoutes = new Hono<{ Bindings: Bindings; Variables: Variables }>()

// Note: Routes historique à extraire
// TODO: Migrer GET /api/production/history/days et /day/:date
