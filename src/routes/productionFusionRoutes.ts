/**
 * 🔄 API FUSION - PRODUCTION DATA + COMMENTS STORE
 * 
 * Cette API fusionne les données de 2 tables:
 * - production_data (D1) : Quantités, arrêts
 * - comments_store (D1) : Commentaires, justifications
 * 
 * Objectif : Lecture combinée sans risque d'écrasement
 */

import { Hono } from 'hono'
import { serverError } from '../middleware/errors'

type Bindings = {
  DB: D1Database;
}

const app = new Hono<{ Bindings: Bindings }>()

/**
 * GET /api/production-fusion/:date
 * Fusionner production_data + comments_store pour une date
 */
app.get('/:date', async (c) => {
  const { DB } = c.env
  const date = c.req.param('date')

  try {
    // 1️⃣ LIRE LES QUANTITÉS (production_data)
    const quantitiesResult = await DB.prepare(`
      SELECT 
        id,
        production_date,
        hour,
        team_number,
        quantity_produced,
        quantity_compliant,
        downtime_minutes,
        hourly_objective,
        EXISTS (
          SELECT 1 FROM downtime_justifications dj
          WHERE dj.production_date = production_data.production_date
            AND dj.hour = production_data.hour
            AND dj.team_number = production_data.team_number
        ) AS is_justified,
        COALESCE((
          SELECT dj.impactTRS FROM downtime_justifications dj
          WHERE dj.production_date = production_data.production_date
            AND dj.hour = production_data.hour
            AND dj.team_number = production_data.team_number
          LIMIT 1
        ), 1) AS impact_trs,
        COALESCE((
          SELECT dj.impactTRG FROM downtime_justifications dj
          WHERE dj.production_date = production_data.production_date
            AND dj.hour = production_data.hour
            AND dj.team_number = production_data.team_number
          LIMIT 1
        ), 1) AS impact_trg,
        updated_at
      FROM production_data
      WHERE production_date = ?
      ORDER BY hour, team_number
    `).bind(date).all()

    // 2️⃣ LIRE LES COMMENTAIRES (comments_store)
    const commentsResult = await DB.prepare(`
      SELECT 
        production_date,
        hour_slot,
        team_number,
        operator_comment,
        justifications,
        updated_at as comment_updated_at
      FROM comments_store
      WHERE production_date = ?
    `).bind(date).all()

    // 3️⃣ FUSIONNER EN JAVASCRIPT
    const quantities = quantitiesResult.results as any[]
    const comments = commentsResult.results as any[]

    const merged = quantities.map((qty) => {
      // Trouver le commentaire correspondant
      const comment = comments.find(
        (c: any) => 
          c.hour_slot === qty.hour && 
          c.team_number === qty.team_number
      )

      return {
        ...qty,
        // Ajouter les champs commentaires
        operator_comment: comment?.operator_comment || null,
        justifications: comment?.justifications ? JSON.parse(comment.justifications) : null,
        comment_updated_at: comment?.comment_updated_at || null
      }
    })

    return c.json({
      success: true,
      date,
      count: merged.length,
      data: merged,
      metadata: {
        quantities_count: quantities.length,
        comments_count: comments.length,
        source: 'FUSION D1 (production_data + comments_store)'
      }
    })
  } catch (error) {
    console.error('[production-fusion] Erreur:', error)
    return serverError(c, error, 500);}
})

/**
 * GET /api/production-fusion/all
 * Fusionner toutes les données (sans filtre date)
 */
app.get('/', async (c) => {
  const { DB } = c.env

  try {
    // 1️⃣ LIRE TOUTES LES QUANTITÉS
    const quantitiesResult = await DB.prepare(`
      SELECT 
        id,
        production_date,
        hour,
        team_number,
        quantity_produced,
        quantity_compliant,
        downtime_minutes,
        hourly_objective,
        EXISTS (
          SELECT 1 FROM downtime_justifications dj
          WHERE dj.production_date = production_data.production_date
            AND dj.hour = production_data.hour
            AND dj.team_number = production_data.team_number
        ) AS is_justified,
        COALESCE((
          SELECT dj.impactTRS FROM downtime_justifications dj
          WHERE dj.production_date = production_data.production_date
            AND dj.hour = production_data.hour
            AND dj.team_number = production_data.team_number
          LIMIT 1
        ), 1) AS impact_trs,
        COALESCE((
          SELECT dj.impactTRG FROM downtime_justifications dj
          WHERE dj.production_date = production_data.production_date
            AND dj.hour = production_data.hour
            AND dj.team_number = production_data.team_number
          LIMIT 1
        ), 1) AS impact_trg,
        updated_at
      FROM production_data
      ORDER BY production_date DESC, hour, team_number
      LIMIT 1000
    `).all()

    // 2️⃣ LIRE TOUS LES COMMENTAIRES
    const commentsResult = await DB.prepare(`
      SELECT 
        production_date,
        hour_slot,
        team_number,
        operator_comment,
        justifications,
        updated_at as comment_updated_at
      FROM comments_store
      ORDER BY production_date DESC
      LIMIT 1000
    `).all()

    // 3️⃣ FUSIONNER
    const quantities = quantitiesResult.results as any[]
    const comments = commentsResult.results as any[]

    const merged = quantities.map((qty) => {
      const comment = comments.find(
        (c: any) => 
          c.production_date === qty.production_date &&
          c.hour_slot === qty.hour && 
          c.team_number === qty.team_number
      )

      return {
        ...qty,
        operator_comment: comment?.operator_comment || null,
        justifications: comment?.justifications ? JSON.parse(comment.justifications) : null,
        comment_updated_at: comment?.comment_updated_at || null
      }
    })

    return c.json({
      success: true,
      count: merged.length,
      data: merged,
      metadata: {
        quantities_count: quantities.length,
        comments_count: comments.length,
        source: 'FUSION D1 (production_data + comments_store)'
      }
    })
  } catch (error) {
    console.error('[production-fusion] Erreur:', error)
    return serverError(c, error, 500);}
})

export default app
