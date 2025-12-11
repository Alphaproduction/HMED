/**
 * 🔄 API MIGRATION - TRANSFERT COMMENTAIRES
 * 
 * Route temporaire pour migrer les commentaires de production_comments vers comments_store
 * À supprimer après migration réussie
 */

import { Hono } from 'hono'

type Bindings = {
  DB: D1Database;
}

const app = new Hono<{ Bindings: Bindings }>()

/**
 * POST /api/migration/comments
 * Migrer les commentaires de production_comments vers comments_store
 */
app.post('/comments', async (c) => {
  const { DB } = c.env

  try {
    // 1. Lire tous les commentaires non vides de production_comments
    const oldComments = await DB.prepare(`
      SELECT 
        production_date,
        hour_slot,
        team_number,
        operator_comment,
        updated_at
      FROM production_comments
      WHERE operator_comment IS NOT NULL 
        AND operator_comment != ''
      ORDER BY updated_at DESC
    `).all()

    console.log(`[Migration] ${oldComments.results.length} commentaires trouvés dans production_comments`)

    let inserted = 0
    let updated = 0
    let skipped = 0
    let errors = 0

    // 2. Insérer chaque commentaire dans comments_store
    for (const comment of oldComments.results) {
      try {
        const result = await DB.prepare(`
          INSERT INTO comments_store (
            production_date,
            hour_slot,
            team_number,
            operator_comment,
            updated_at
          ) VALUES (?, ?, ?, ?, ?)
          ON CONFLICT(production_date, hour_slot, team_number)
          DO UPDATE SET
            operator_comment = CASE 
              WHEN excluded.updated_at > comments_store.updated_at 
              THEN excluded.operator_comment 
              ELSE comments_store.operator_comment 
            END,
            updated_at = CASE 
              WHEN excluded.updated_at > comments_store.updated_at 
              THEN excluded.updated_at 
              ELSE comments_store.updated_at 
            END
        `).bind(
          comment.production_date,
          comment.hour_slot,
          comment.team_number,
          comment.operator_comment,
          comment.updated_at
        ).run()

        if (result.meta.changes > 0) {
          // Vérifier si c'est un INSERT ou UPDATE en regardant le last_row_id
          if (result.meta.last_row_id > 0) {
            inserted++
          } else {
            updated++
          }
        } else {
          skipped++
        }
      } catch (error) {
        errors++
        console.error(`[Migration] Erreur pour ${comment.production_date} ${comment.hour_slot} T${comment.team_number}:`, error)
      }
    }

    return c.json({
      success: true,
      message: 'Migration terminée',
      stats: {
        total: oldComments.results.length,
        inserted,
        updated,
        skipped,
        errors
      }
    })
  } catch (error) {
    console.error('[Migration] Erreur:', error)
    return c.json({ 
      error: 'Erreur migration commentaires',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, 500)
  }
})

/**
 * GET /api/migration/status
 * Vérifier l'état des tables avant/après migration
 */
app.get('/status', async (c) => {
  const { DB } = c.env

  try {
    // Compter dans production_comments
    const oldCount = await DB.prepare(`
      SELECT COUNT(*) as count
      FROM production_comments
      WHERE operator_comment IS NOT NULL 
        AND operator_comment != ''
    `).first()

    // Compter dans comments_store
    const newCount = await DB.prepare(`
      SELECT COUNT(*) as count
      FROM comments_store
      WHERE operator_comment IS NOT NULL 
        AND operator_comment != ''
    `).first()

    return c.json({
      success: true,
      production_comments: {
        total: oldCount?.count || 0,
        table: 'production_comments (ANCIENNE)'
      },
      comments_store: {
        total: newCount?.count || 0,
        table: 'comments_store (NOUVELLE - D3)'
      },
      migration_needed: (oldCount?.count || 0) > (newCount?.count || 0)
    })
  } catch (error) {
    console.error('[Migration] Erreur status:', error)
    return c.json({ 
      error: 'Erreur vérification status',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, 500)
  }
})

/**
 * DELETE /api/migration/old-table
 * Supprimer l'ancienne table production_comments
 * 
 * ⚠️ ATTENTION: Cette action est IRRÉVERSIBLE !
 * Vérifier avec /api/migration/status que migration_needed = false
 */
app.delete('/old-table', async (c) => {
  const { DB } = c.env

  try {
    // 1. Vérifier d'abord que la migration est terminée
    const oldCount = await DB.prepare(`
      SELECT COUNT(*) as count
      FROM production_comments
      WHERE operator_comment IS NOT NULL 
        AND operator_comment != ''
    `).first()

    const newCount = await DB.prepare(`
      SELECT COUNT(*) as count
      FROM comments_store
      WHERE operator_comment IS NOT NULL 
        AND operator_comment != ''
    `).first()

    if ((oldCount?.count || 0) > (newCount?.count || 0)) {
      return c.json({
        error: 'MIGRATION INCOMPLETE',
        message: 'Impossible de supprimer production_comments: migration non terminée',
        details: {
          production_comments: oldCount?.count || 0,
          comments_store: newCount?.count || 0,
          missing: (oldCount?.count || 0) - (newCount?.count || 0)
        }
      }, 400)
    }

    // 2. Supprimer l'ancienne table
    await DB.prepare(`DROP TABLE IF EXISTS production_comments`).run()

    console.log('[Migration] Table production_comments supprimée')

    return c.json({
      success: true,
      message: 'Table production_comments supprimée avec succès',
      action: 'CLEANED',
      details: {
        comments_migrated: newCount?.count || 0,
        table_removed: 'production_comments'
      }
    })
  } catch (error) {
    console.error('[Migration] Erreur suppression:', error)
    return c.json({ 
      error: 'Erreur suppression table',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, 500)
  }
})

export default app
