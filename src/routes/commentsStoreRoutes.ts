/**
 * 🔒 API COMMENTS STORE - ISOLATION TOTALE
 * 
 * Cette API écrit UNIQUEMENT dans la table `comments_store`
 * Elle N'A PAS accès à `production_data`
 * 
 * Objectif : Empêcher physiquement tout écrasement de quantités
 */

import { Hono } from 'hono'

type Bindings = {
  DB: D1Database;
}

const app = new Hono<{ Bindings: Bindings }>()

/**
 * POST /api/comments-store
 * Sauvegarder UNIQUEMENT les commentaires et justifications
 * AUCUNE quantité acceptée
 */
app.post('/', async (c) => {
  const { DB } = c.env
  const body = await c.req.json()

  // 🔒 VALIDATION: Seuls les champs texte sont acceptés
  const { 
    production_date, 
    hour_slot, 
    team_number, 
    operator_comment,
    justifications
  } = body

  // ⛔ REFUSER si des champs de quantité sont présents
  if ('quantity_produced' in body || 'quantity_compliant' in body || 'downtime_minutes' in body) {
    return c.json({ 
      error: 'FORBIDDEN: Cette API n\'accepte QUE des commentaires/justifications',
      message: 'Utilisez /api/production pour les quantités'
    }, 403)
  }

  try {
    // 🔒 INSERT ou UPDATE dans comments_store UNIQUEMENT
    const result = await DB.prepare(`
      INSERT INTO comments_store (
        production_date,
        hour_slot,
        team_number,
        operator_comment,
        justifications,
        updated_at
      ) VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
      ON CONFLICT(production_date, hour_slot, team_number)
      DO UPDATE SET
        operator_comment = excluded.operator_comment,
        justifications = excluded.justifications,
        updated_at = CURRENT_TIMESTAMP
    `).bind(
      production_date,
      hour_slot,
      team_number,
      operator_comment || null,
      justifications ? JSON.stringify(justifications) : null
    ).run()

    return c.json({
      success: true,
      message: 'Commentaire sauvegardé dans comments_store (isolation totale)',
      data: {
        production_date,
        hour_slot,
        team_number,
        operator_comment,
        justifications
      }
    })
  } catch (error) {
    console.error('[comments-store] Erreur:', error)
    return c.json({ 
      error: 'Erreur sauvegarde commentaire',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, 500)
  }
})

/**
 * GET /api/comments-store/stats
 * Statistiques de la table comments_store (D3)
 */
app.get('/stats', async (c) => {
  const { DB } = c.env

  try {
    const countResult = await DB.prepare(`
      SELECT COUNT(*) as count FROM comments_store
    `).first() as any

    const count = countResult?.count || 0

    return c.json({
      success: true,
      count,
      table: 'comments_store',
      architecture: 'D3',
      timestamp: new Date().toISOString()
    })
  } catch (error) {
    console.error('[comments-store] Erreur stats:', error)
    return c.json({ 
      error: 'Erreur récupération statistiques',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, 500)
  }
})

/**
 * GET /api/comments-store/:date
 * Récupérer UNIQUEMENT les commentaires pour une date
 */
app.get('/:date', async (c) => {
  const { DB } = c.env
  const date = c.req.param('date')

  try {
    const result = await DB.prepare(`
      SELECT 
        id,
        production_date,
        hour_slot,
        team_number,
        operator_comment,
        justifications,
        updated_at
      FROM comments_store
      WHERE production_date = ?
      ORDER BY hour_slot, team_number
    `).bind(date).all()

    // Parse JSON justifications
    const comments = result.results.map((row: any) => ({
      ...row,
      justifications: row.justifications ? JSON.parse(row.justifications) : null
    }))

    return c.json({
      success: true,
      date,
      count: comments.length,
      comments
    })
  } catch (error) {
    console.error('[comments-store] Erreur lecture:', error)
    return c.json({ 
      error: 'Erreur lecture commentaires',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, 500)
  }
})

export default app
