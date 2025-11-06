import { Hono } from 'hono'

type Bindings = {
  DB: D1Database
}

type Variables = {
  session: D1DatabaseSession
}

export const auditRoutes = new Hono<{ Bindings: Bindings; Variables: Variables }>()

// 📜 Route: GET /api/audit/:record_id - Historique complet d'une entrée
auditRoutes.get('/:record_id', async (c) => {
  try {
    const session = c.get('session')
    if (!session) {
      throw new Error('D1 session non disponible')
    }

    const record_id = parseInt(c.req.param('record_id'))
    
    if (isNaN(record_id)) {
      return c.json({ 
        success: false, 
        error: 'Invalid record_id' 
      }, 400)
    }

    console.log(`📜 [API GET /api/audit/${record_id}] Récupération historique...`)

    // Récupérer tous les événements d'audit pour cette entrée
    const result = await session.prepare(`
      SELECT 
        audit_id,
        record_id,
        action_type,
        action_timestamp,
        old_values,
        new_values,
        changed_fields,
        user_identifier,
        ip_address
      FROM production_data_audit
      WHERE record_id = ?
      ORDER BY action_timestamp DESC
    `).bind(record_id).all()

    console.log(`✅ [API GET /api/audit/${record_id}] ${result.results?.length || 0} événements trouvés`)

    // Parser les valeurs JSON
    const events = (result.results || []).map(row => ({
      ...row,
      old_values: row.old_values ? JSON.parse(row.old_values as string) : null,
      new_values: row.new_values ? JSON.parse(row.new_values as string) : null
    }))

    return c.json({ 
      success: true, 
      record_id,
      total_events: events.length,
      events 
    })
  } catch (error) {
    console.error('Audit query error:', error)
    return c.json({ 
      success: false, 
      error: String(error) 
    }, 500)
  }
})

// 📊 Route: GET /api/audit/stats - Statistiques globales d'audit
auditRoutes.get('/stats/global', async (c) => {
  try {
    const session = c.get('session')
    if (!session) {
      throw new Error('D1 session non disponible')
    }

    console.log('📊 [API GET /api/audit/stats/global] Calcul statistiques...')

    // Statistiques par type d'action
    const stats = await session.prepare(`
      SELECT 
        action_type,
        COUNT(*) as count,
        MIN(action_timestamp) as first_action,
        MAX(action_timestamp) as last_action
      FROM production_data_audit
      GROUP BY action_type
    `).all()

    // Total d'événements
    const total = await session.prepare(`
      SELECT COUNT(*) as total FROM production_data_audit
    `).first()

    console.log(`✅ [API GET /api/audit/stats/global] ${total?.total || 0} événements au total`)

    return c.json({ 
      success: true,
      total_events: total?.total || 0,
      by_action_type: stats.results || []
    })
  } catch (error) {
    console.error('Audit stats error:', error)
    return c.json({ 
      success: false, 
      error: String(error) 
    }, 500)
  }
})

// 🔍 Route: GET /api/audit/recent - Derniers événements d'audit
auditRoutes.get('/recent/:limit?', async (c) => {
  try {
    const session = c.get('session')
    if (!session) {
      throw new Error('D1 session non disponible')
    }

    const limit = parseInt(c.req.param('limit') || '50')
    
    console.log(`🔍 [API GET /api/audit/recent] Récupération des ${limit} derniers événements...`)

    const result = await session.prepare(`
      SELECT 
        audit_id,
        record_id,
        action_type,
        action_timestamp,
        changed_fields
      FROM production_data_audit
      ORDER BY action_timestamp DESC
      LIMIT ?
    `).bind(limit).all()

    console.log(`✅ [API GET /api/audit/recent] ${result.results?.length || 0} événements récents`)

    return c.json({ 
      success: true,
      events: result.results || []
    })
  } catch (error) {
    console.error('Audit recent error:', error)
    return c.json({ 
      success: false, 
      error: String(error) 
    }, 500)
  }
})
