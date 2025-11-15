import { Hono } from 'hono'

type Bindings = { DB: D1Database }
type Variables = { session: D1DatabaseSession }

export const aicRoutes = new Hono<{ Bindings: Bindings; Variables: Variables }>()

// ==========================================
// 💡 ROUTES AMÉLIORATION CONTINUE (AIC)
// ==========================================

// POST /api/improvements - Créer une amélioration
aicRoutes.post('/', async (c) => {
  try {
    const { env } = c
    const body = await c.req.json()
    
    const { date, hour, team, category, description, impact, status = 'pending' } = body
    
    // Validation
    if (!date || hour === undefined || !team || !category || !description) {
      return c.json({
        success: false,
        error: 'Champs obligatoires manquants'
      }, 400)
    }
    
    // AUTO-CRÉATION: Créer la table si elle n'existe pas (première utilisation)
    try {
      await env.DB.prepare(`
        CREATE TABLE IF NOT EXISTS continuous_improvements (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          date TEXT NOT NULL,
          hour INTEGER NOT NULL,
          team TEXT NOT NULL,
          description TEXT NOT NULL,
          category TEXT NOT NULL,
          status TEXT NOT NULL DEFAULT 'pending',
          validated_by TEXT,
          validated_at TEXT,
          impact TEXT,
          created_at TEXT DEFAULT (datetime('now')),
          updated_at TEXT DEFAULT (datetime('now'))
        )
      `).run()
      
      // Créer les index
      await env.DB.prepare(`CREATE INDEX IF NOT EXISTS idx_improvements_date ON continuous_improvements(date)`).run()
      await env.DB.prepare(`CREATE INDEX IF NOT EXISTS idx_improvements_status ON continuous_improvements(status)`).run()
      await env.DB.prepare(`CREATE INDEX IF NOT EXISTS idx_improvements_team ON continuous_improvements(team)`).run()
    } catch (tableError) {
      console.warn('⚠️ [API] Table déjà existante ou erreur création:', tableError.message)
      // Continue même si erreur (table existe déjà)
    }
    
    // Insertion
    const result = await env.DB.prepare(`
      INSERT INTO continuous_improvements (date, hour, team, category, description, impact, status)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).bind(date, hour, team, category, description, impact, status).run()
    
    return c.json({
      success: true,
      improvement_id: result.meta.last_row_id,
      message: 'Amélioration enregistrée avec succès'
    })
    
  } catch (error) {
    console.error('❌ [API] Erreur création amélioration:', error)
    return c.json({
      success: false,
      error: 'Erreur serveur',
      message: error.message
    }, 500)
  }
})

// GET /api/improvements - Récupérer toutes les améliorations
aicRoutes.get('/', async (c) => {
  try {
    const { env } = c
    
    const result = await env.DB.prepare(`
      SELECT * FROM continuous_improvements
      ORDER BY date DESC, hour DESC
    `).all()
    
    return c.json({
      success: true,
      improvements: result.results || []
    })
    
  } catch (error) {
    console.error('❌ [API] Erreur récupération améliorations:', error)
    return c.json({
      success: false,
      error: 'Erreur serveur',
      message: error.message
    }, 500)
  }
})

// GET /api/improvements/pending-count - Compter les améliorations en attente
aicRoutes.get('/pending-count', async (c) => {
  try {
    const { env } = c
    
    const result = await env.DB.prepare(`
      SELECT COUNT(*) as count FROM continuous_improvements
      WHERE status = 'pending'
    `).first()
    
    return c.json({
      success: true,
      count: result?.count || 0
    })
    
  } catch (error) {
    console.error('❌ [API] Erreur comptage améliorations:', error)
    return c.json({
      success: false,
      error: 'Erreur serveur',
      message: error.message
    }, 500)
  }
})
