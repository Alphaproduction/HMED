import { Hono } from 'hono'

type Bindings = { DB: D1Database }
type Variables = { session: D1DatabaseSession }

export const aicRoutes = new Hono<{ Bindings: Bindings; Variables: Variables }>()

// Note: Routes AIC (improvements) à extraire
// TODO: Migrer toutes les routes /api/improvements
