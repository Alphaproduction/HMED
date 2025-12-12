import { Hono } from 'hono'
import { zValidator } from '@hono/zod-validator'
import { z } from 'zod'

/**
 * ============================================================
 * 📝 v10.0.0 - API COMMENTAIRES - TABLE INDÉPENDANTE
 * ============================================================
 * 
 * OBJECTIF : Séparer complètement les commentaires des quantités
 * 
 * WORKFLOW :
 * 1. Frontend : Utilisateur modifie un commentaire
 * 2. Frontend : Appel à POST /api/comments avec { date, hour, team, comment }
 * 3. Backend : UPDATE CHIRURGICAL sur production_comments uniquement
 * 4. Résultat : Quantités protégées, pas de risque d'overwrite
 * 
 * AVANTAGES :
 * - Indépendance totale (0 risque d'écrasement de quantité)
 * - Performance (UPDATE ciblé, pas de JOIN)
 * - Simplicité (1 table = 1 responsabilité)
 * - Évolutivité (facile d'ajouter versioning, tags, etc.)
 */

type Bindings = {
  DB: D1Database
}

const commentRoutes = new Hono<{ Bindings: Bindings }>()

// ============================================================
// 📊 GET /api/comments/stats - Obtenir statistiques de la table comments_store (D3)
// v10.3.2: Migré vers comments_store après suppression production_comments
// ============================================================
commentRoutes.get('/stats', async (c) => {
  const { DB } = c.env

  console.log(`📊 [v10.3.2 GET STATS] Récupération statistiques comments_store (D3)`)

  try {
    // Compter le nombre total d'entrées dans comments_store (D3)
    const countResult = await DB.prepare(`
      SELECT COUNT(*) as count FROM comments_store
    `).first() as any

    const count = countResult?.count || 0
    console.log(`✅ [v10.3.2] ${count} commentaires dans comments_store (D3)`)

    return c.json({
      success: true,
      count,
      table: 'comments_store',
      architecture: 'D3',
      timestamp: new Date().toISOString()
    })
  } catch (error: any) {
    console.error('❌ [v10.3.2 GET STATS ERROR]:', error)
    return c.json({
      success: false,
      error: error.message || 'Erreur lors de la récupération des statistiques',
      count: 0
    }, 500)
  }
})

// ============================================================
// 📋 GET /api/comments/all - Charger tous les commentaires récents (limit 100)
// v10.0.7: Pour affichage dans le diagnostic système
// ============================================================
commentRoutes.get('/all', async (c) => {
  const { DB } = c.env
  const limit = parseInt(c.req.query('limit') || '100')

  console.log(`📋 [v10.0.7 GET ALL COMMENTS] limit=${limit}`)

  try {
    const result = await DB.prepare(`
      SELECT 
        production_date,
        hour_slot,
        team_number,
        operator_comment,
        updated_at
      FROM production_comments
      ORDER BY production_date DESC, hour_slot DESC
      LIMIT ?
    `).bind(limit).all()

    console.log(`✅ [v10.0.7] ${result.results?.length || 0} commentaires chargés`)

    return c.json({
      success: true,
      comments: result.results || [],
      count: result.results?.length || 0
    })
  } catch (error: any) {
    console.error('❌ [v10.0.7 GET ALL COMMENTS ERROR]:', error)
    return c.json({
      success: false,
      error: error.message || 'Erreur lors du chargement des commentaires',
      comments: [],
      count: 0
    }, 500)
  }
})

// ============================================================
// 🔍 GET /api/comments/:date - Charger tous les commentaires pour une date
// ============================================================
commentRoutes.get('/:date', async (c) => {
  const { DB } = c.env
  const date = c.req.param('date')
  const team = c.req.query('team')

  console.log(`📝 [v10.0.0 GET COMMENTS] date=${date}, team=${team || 'all'}`)

  try {
    let query = `
      SELECT 
        production_date,
        hour_slot,
        team_number,
        operator_comment,
        updated_at
      FROM production_comments
      WHERE production_date = ?
    `
    const params: any[] = [date]

    // Filtrer par équipe si spécifiée
    if (team) {
      query += ' AND team_number = ?'
      params.push(parseInt(team))
    }

    query += ' ORDER BY hour_slot, team_number'

    const result = await DB.prepare(query).bind(...params).all()

    console.log(`✅ [v10.0.0] ${result.results?.length || 0} commentaires chargés pour ${date}`)

    return c.json({
      success: true,
      date,
      team: team || 'all',
      comments: result.results || [],
      count: result.results?.length || 0
    })
  } catch (error: any) {
    console.error('❌ [v10.0.0 GET COMMENTS ERROR]:', error)
    return c.json({
      success: false,
      error: error.message || 'Erreur lors du chargement des commentaires'
    }, 500)
  }
})

// ============================================================
// 💾 POST /api/comments - Sauvegarder UN commentaire (UPDATE CHIRURGICAL)
// ============================================================
const commentSchema = z.object({
  production_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Format attendu: YYYY-MM-DD'),
  hour_slot: z.string().min(1, 'hour_slot requis'),
  team_number: z.number().int().min(1).max(3),
  operator_comment: z.string()
})

commentRoutes.post('/', zValidator('json', commentSchema), async (c) => {
  const { DB } = c.env
  const body = c.req.valid('json')
  const { production_date, hour_slot, team_number, operator_comment } = body

  console.log(`💾 [v10.0.0 SAVE COMMENT] ${production_date} ${hour_slot} T${team_number}`)
  console.log(`   → Comment: "${operator_comment.substring(0, 50)}${operator_comment.length > 50 ? '...' : ''}"`)

  try {
    // ============================================================
    // 🎯 UPDATE CHIRURGICAL - AUCUN RISQUE POUR QUANTITÉS
    // ============================================================
    // UPSERT : INSERT si la ligne n'existe pas, UPDATE sinon
    const result = await DB.prepare(`
      INSERT INTO production_comments (
        production_date,
        hour_slot,
        team_number,
        operator_comment,
        created_at,
        updated_at
      ) VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
      ON CONFLICT(production_date, hour_slot, team_number) 
      DO UPDATE SET
        operator_comment = excluded.operator_comment,
        updated_at = CURRENT_TIMESTAMP
    `).bind(
      production_date,
      hour_slot,
      team_number,
      operator_comment
    ).run()

    console.log(`✅ [v10.0.0] Commentaire sauvegardé (${result.meta.changes} changements)`)

    // Retourner les données confirmées
    return c.json({
      success: true,
      action: result.meta.changes > 0 ? 'updated' : 'unchanged',
      data: {
        production_date,
        hour_slot,
        team_number,
        operator_comment,
        updated_at: new Date().toISOString()
      },
      message: 'Commentaire sauvegardé avec succès (quantités protégées)'
    })
  } catch (error: any) {
    console.error('❌ [v10.0.0 SAVE COMMENT ERROR]:', error)
    return c.json({
      success: false,
      error: error.message || 'Erreur lors de la sauvegarde du commentaire'
    }, 500)
  }
})

// ============================================================
// 🗑️ DELETE /api/comments - Supprimer un commentaire
// ============================================================
const deleteSchema = z.object({
  production_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  hour_slot: z.string().min(1),
  team_number: z.number().int().min(1).max(3)
})

commentRoutes.delete('/', zValidator('json', deleteSchema), async (c) => {
  const { DB } = c.env
  const body = c.req.valid('json')
  const { production_date, hour_slot, team_number } = body

  console.log(`🗑️ [v10.0.0 DELETE COMMENT] ${production_date} ${hour_slot} T${team_number}`)

  try {
    const result = await DB.prepare(`
      DELETE FROM production_comments
      WHERE production_date = ? 
        AND hour_slot = ? 
        AND team_number = ?
    `).bind(production_date, hour_slot, team_number).run()

    console.log(`✅ [v10.0.0] Commentaire supprimé (${result.meta.changes} lignes)`)

    return c.json({
      success: true,
      deleted: result.meta.changes,
      message: result.meta.changes > 0 
        ? 'Commentaire supprimé avec succès' 
        : 'Aucun commentaire trouvé à supprimer'
    })
  } catch (error: any) {
    console.error('❌ [v10.0.0 DELETE COMMENT ERROR]:', error)
    return c.json({
      success: false,
      error: error.message || 'Erreur lors de la suppression du commentaire'
    }, 500)
  }
})

export { commentRoutes }
